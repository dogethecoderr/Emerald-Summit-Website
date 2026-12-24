import type { ReactNode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginPage from '../LoginPage';

const auth = vi.hoisted(() => ({ send: vi.fn(), verify: vi.fn(), google: vi.fn(), linkedin: vi.fn(), isTest: vi.fn(), testSignIn: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ session: null, profile: null, clearSignInError: vi.fn() }) }));
vi.mock('../../services/auth', () => ({ sendSignInCode: (email: string, role: string) => auth.send(email, role), verifySignInCode: (email: string, code: string) => auth.verify(email, code), signInWithGoogle: auth.google, signInWithLinkedIn: (role: string) => auth.linkedin(role), signInWithGoogleIdToken: vi.fn(), isTestAccount: (email: string) => auth.isTest(email), signInWithTestAccount: (email: string, password: string) => auth.testSignIn(email, password) }));
// Most tests use the email box; one checks it is hidden when switched off.
const flags = vi.hoisted(() => ({ emailCode: true }));
vi.mock('../../lib/emailCodeSignIn', () => ({ get isEmailCodeSignInEnabled() { return flags.emailCode; } }));
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: true, supabase: null }));
// Google's script can't load in tests, so the page shows the redirect button.
const google = vi.hoisted(() => ({ api: null as unknown }));
vi.mock('../../lib/googleIdentity', () => ({ GOOGLE_WEB_CLIENT_ID: 'web', loadGoogleIdentity: async () => google.api, makeNonce: async () => ({ raw: 'r', hashed: 'h' }) }));
vi.mock('../../components/AuthLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</>, AUTH_ENTER: '', authStagger: () => ({}) }));

beforeEach(() => {
  vi.clearAllMocks();
  google.api = null;
  flags.emailCode = true;
  auth.send.mockResolvedValue(undefined);
  auth.verify.mockResolvedValue(undefined);
  auth.isTest.mockResolvedValue(false);
  auth.testSignIn.mockResolvedValue(undefined);
});

test('expert email sign-in requires a verified code and offers no local approval bypass', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/login/expert']}><Routes><Route path="/login/:role" element={<LoginPage />} /><Route path="/home" element={<div>Signed-in dashboard</div>} /></Routes></MemoryRouter>);
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continue with LinkedIn' })).toBeInTheDocument();
  expect(screen.queryByText('Use demo mode')).not.toBeInTheDocument();
  await user.type(screen.getByLabelText('Email'), 'Expert@Example.com');
  await user.click(screen.getByRole('button', { name: 'Send sign-in code' }));
  expect(auth.send).toHaveBeenCalledWith('expert@example.com', 'expert');
  expect(auth.verify).not.toHaveBeenCalled();
  await user.type(await screen.findByLabelText('Sign-in code'), '12345678');
  await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));
  expect(auth.verify).toHaveBeenCalledWith('expert@example.com', '12345678');
  expect(await screen.findByText('Signed-in dashboard')).toBeInTheDocument();
});

test('a test account types the shared password instead of getting a code', async () => {
  auth.isTest.mockResolvedValue(true);
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/login/participant']}><Routes><Route path="/login/:role" element={<LoginPage />} /><Route path="/home" element={<div>Signed-in dashboard</div>} /></Routes></MemoryRouter>);
  await user.type(screen.getByLabelText('Email'), 'Admin@Test.Example');
  await user.click(screen.getByRole('button', { name: 'Send sign-in code' }));
  expect(auth.send).not.toHaveBeenCalled();
  expect(screen.getByText('admin@test.example is a test account. Enter the test account password.', { exact: false })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  await user.type(screen.getByLabelText('Password'), 'shared');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(auth.testSignIn).toHaveBeenCalledWith('admin@test.example', 'shared');
  expect(await screen.findByText('Signed-in dashboard')).toBeInTheDocument();
});

test('use a different email leaves the password step', async () => {
  auth.isTest.mockResolvedValue(true);
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/login/participant']}><Routes><Route path="/login/:role" element={<LoginPage />} /></Routes></MemoryRouter>);
  await user.type(screen.getByLabelText('Email'), 'admin@test.example');
  await user.click(screen.getByRole('button', { name: 'Send sign-in code' }));
  await user.click(screen.getByRole('button', { name: 'Use a different email' }));
  expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toBeEnabled();
});

test('organizer sign in is for admins and test accounts and may create an allowlisted admin', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/login/admin?mode=signup']}><Routes><Route path="/login/:role" element={<LoginPage />} /></Routes></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Organizer sign in' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sign up' })).not.toBeInTheDocument();
  await user.type(screen.getByLabelText('Email'), 'admin@example.com');
  await user.click(screen.getByRole('button', { name: 'Send sign-in code' }));
  expect(auth.send).toHaveBeenLastCalledWith('admin@example.com', 'admin');
});

const renderLogin = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/login/:role" element={<LoginPage />} />
      <Route path="/home" element={<p>Home page</p>} />
    </Routes>
  </MemoryRouter>,
);

async function signInWithCode(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'half@example.com');
  await user.click(screen.getByRole('button', { name: 'Send sign-in code' }));
  await user.type(await screen.findByLabelText('Sign-in code'), '123456');
  await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));
}

// A new or unfinished account is sent on to the sign-up questions from Home.
test.each(['/login/participant', '/login/participant?mode=signup'])('an emailed code goes on to Home from %s', async (path) => {
  const user = userEvent.setup();
  renderLogin(path);
  await signInWithCode(user);
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(auth.send).toHaveBeenCalledWith('half@example.com', 'participant');
});

test('Sign in with Google goes on to Home, new account or not', async () => {
  let signIn: (r: { credential: string }) => void;
  google.api = {
    initialize: (o: { callback: typeof signIn }) => { signIn = o.callback; },
    renderButton: (slot: HTMLElement) => {
      const button = document.createElement('button');
      button.textContent = 'Google signs in here';
      button.onclick = () => signIn({ credential: 'token' });
      slot.append(button);
    },
  };
  const user = userEvent.setup();
  renderLogin('/login/participant');
  await user.click(await screen.findByRole('button', { name: 'Google signs in here' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test('LinkedIn is the first way in for experts, and only for experts', async () => {
  const user = userEvent.setup();
  auth.linkedin.mockResolvedValue(undefined);
  const { unmount } = render(<MemoryRouter initialEntries={['/login/expert?mode=signup']}><Routes><Route path="/login/:role" element={<LoginPage />} /></Routes></MemoryRouter>);
  const linkedin = await screen.findByRole('button', { name: 'Continue with LinkedIn' });
  const google = screen.getByRole('button', { name: 'Continue with Google' });
  expect(linkedin.compareDocumentPosition(google) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await user.click(linkedin);
  expect(auth.linkedin).toHaveBeenCalledWith('expert');
  unmount();
  render(<MemoryRouter initialEntries={['/login/participant']}><Routes><Route path="/login/:role" element={<LoginPage />} /></Routes></MemoryRouter>);
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Continue with LinkedIn' })).not.toBeInTheDocument();
});

test('with email codes off, role pages show only Google and organizers keep the email box', async () => {
  flags.emailCode = false;
  const { unmount } = render(<MemoryRouter initialEntries={['/login/participant']}><Routes><Route path="/login/:role" element={<LoginPage />} /></Routes></MemoryRouter>);
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send sign-in code' })).not.toBeInTheDocument();
  expect(screen.getByText('Continue with Google, using the email on your account.')).toBeInTheDocument();
  unmount();

  render(<MemoryRouter initialEntries={['/login/admin']}><Routes><Route path="/login/:role" element={<LoginPage />} /></Routes></MemoryRouter>);
  expect(await screen.findByLabelText('Email')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Send sign-in code' })).toBeInTheDocument();
});

test('people are told which emails they agree to, whether they sign up or sign in', async () => {
  for (const path of ['/login/participant?mode=signup', '/login/expert', '/login/volunteer']) {
    const { unmount } = render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/login/:role" element={<LoginPage />} /></Routes></MemoryRouter>);
    expect(await screen.findByText(/^By continuing, you agree .*to get emails and notifications about your account/)).toBeInTheDocument();
    unmount();
  }
});
