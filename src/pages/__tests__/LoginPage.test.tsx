import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { EAF_VOLUNTEER_URL } from '../../components/EafLogo';
import LoginPage from '../LoginPage';

const auth = vi.hoisted(() => ({
  send: vi.fn(), verify: vi.fn(), google: vi.fn(), apple: vi.fn(), isTest: vi.fn(), testSignIn: vi.fn(), hint: vi.fn(),
  state: { session: null as unknown, profile: null as unknown, signInError: null as string | null },
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ ...auth.state, clearSignInError: vi.fn() }) }));
vi.mock('../../services/auth', () => ({
  sendSignInCode: (...a: unknown[]) => auth.send(...a),
  verifySignInCode: (...a: unknown[]) => auth.verify(...a),
  signInWithGoogle: (...a: unknown[]) => auth.google(...a),
  signInWithGoogleIdToken: vi.fn(),
  signInWithAppleIdToken: (...a: unknown[]) => auth.apple(...a),
  isTestAccount: (email: string) => auth.isTest(email),
  signInWithTestAccount: (...a: unknown[]) => auth.testSignIn(...a),
  needsProfileSetup: (p: { profile_setup_complete?: boolean } | null) => p?.profile_setup_complete !== true,
  setRoleHint: (role: string | null) => auth.hint(role),
}));
const flags = vi.hoisted(() => ({ emailCode: true }));
vi.mock('../../lib/emailCodeSignIn', () => ({ get isEmailCodeSignInEnabled() { return flags.emailCode; } }));
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: true, supabase: null }));
// Google's script can't load in tests, so the page shows the redirect button.
const google = vi.hoisted(() => ({ api: null as unknown }));
vi.mock('../../lib/googleIdentity', () => ({ GOOGLE_WEB_CLIENT_ID: 'web', loadGoogleIdentity: async () => google.api, makeNonce: async () => ({ raw: 'r', hashed: 'h' }) }));
const apple = vi.hoisted(() => ({ id: '', ask: vi.fn() }));
vi.mock('../../lib/appleIdentity', () => ({ get APPLE_SERVICES_ID() { return apple.id; }, loadAppleIdentity: async () => ({}), askApple: (_api: unknown, nonce: string) => apple.ask(nonce) }));
vi.mock('../../components/ChangeRolePanel', () => ({ default: ({ role }: { role: { label: string } }) => <p>Change to {role.label}</p> }));

beforeEach(() => {
  vi.clearAllMocks();
  google.api = null;
  apple.id = '';
  flags.emailCode = true;
  auth.state = { session: null, profile: null, signInError: null };
  auth.send.mockResolvedValue(undefined);
  auth.verify.mockResolvedValue(undefined);
  auth.isTest.mockResolvedValue(false);
  auth.testSignIn.mockResolvedValue(undefined);
});

const open = (path = '/login') => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/" element={<p>Landing page</p>} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/login/:role" element={<LoginPage />} />
      <Route path="/home" element={<p>Home page</p>} />
    </Routes>
  </MemoryRouter>,
);
const go = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Continue' }));
async function typeEmail(user: ReturnType<typeof userEvent.setup>, email: string) {
  await user.type(screen.getByLabelText('Email'), email);
  await user.click(screen.getByRole('button', { name: 'Continue with email' }));
}

test.each(['/login', '/login/expert', '/login/admin'])('%s asks only how to sign in: no role to pick, no sign in or sign up, no LinkedIn', async (path) => {
  apple.id = 'web.id';
  open(path);
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continue with Apple' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continue with email' })).toBeInTheDocument();
  expect(screen.queryByText(/LinkedIn|Participant|Expert|Organizer/)).toBeNull();
  expect(screen.queryByRole('radio')).toBeNull();
  if (path === '/login') expect(screen.getByRole('heading', { level: 1, name: 'Welcome to the Summit' })).toBeInTheDocument();
  // The email box is right here, not on a step of its own.
  expect(screen.getByLabelText('Email')).toBeInTheDocument();
  expect(screen.getByAltText('Emerald Summit')).toBeInTheDocument();
  expect(screen.getByAltText('Emerald Academic Foundation')).toBeInTheDocument();
  expect(screen.queryByAltText('Archie')).toBeNull();
});

test('the logos open the Summit front page and the EAF website', async () => {
  const user = userEvent.setup();
  open();
  expect(screen.getByRole('link', { name: /Emerald Academic Foundation/ })).toHaveAttribute('href', 'https://www.ehsacademics.org/home');
  await user.click(screen.getByRole('link', { name: /Emerald Summit/ }));
  expect(screen.getByText('Landing page')).toBeInTheDocument();
});

test('an emailed code signs in and goes on to Home, new account or not', async () => {
  const user = userEvent.setup();
  open();
  await typeEmail(user, 'Maya@Example.com');
  expect(auth.send).toHaveBeenCalledWith('maya@example.com');
  expect(auth.verify).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent('Type the code we sent to maya@example.com');
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await user.type(screen.getByLabelText('Sign-in code'), '123456');
  await go(user);
  expect(auth.verify).toHaveBeenCalledWith('maya@example.com', '123456');
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test('Back goes one step at a time and keeps the email; a new code can be sent', async () => {
  const user = userEvent.setup();
  open();
  await typeEmail(user, 'maya@example.com');
  await user.click(await screen.findByRole('button', { name: 'Send a new code' }));
  expect(auth.send).toHaveBeenCalledTimes(2);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByLabelText('Email')).toHaveValue('maya@example.com');
  expect(screen.getByRole('button', { name: 'Continue with email' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('Landing page')).toBeInTheDocument();
});

test('a mistyped email is not sent a code', async () => {
  const user = userEvent.setup();
  open();
  await typeEmail(user, 'maya@');
  expect(auth.isTest).not.toHaveBeenCalled();
  expect(auth.send).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Email')).toHaveFocus();
});

test('a test account types the shared password instead of getting a code', async () => {
  auth.isTest.mockResolvedValue(true);
  const user = userEvent.setup();
  open();
  await typeEmail(user, 'Admin@Test.Example');
  expect(auth.send).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await user.type(await screen.findByLabelText('Password'), 'shared');
  await go(user);
  expect(auth.testSignIn).toHaveBeenCalledWith('admin@test.example', 'shared');
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test('Google goes on to Home', async () => {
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
  open();
  await user.click(await screen.findByRole('button', { name: 'Google signs in here' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test('Apple goes on to Home; closing its window changes nothing', async () => {
  apple.id = 'web.id';
  apple.ask.mockResolvedValueOnce(null);
  const user = userEvent.setup();
  open();
  await user.click(screen.getByRole('button', { name: 'Continue with Apple' }));
  expect(auth.apple).not.toHaveBeenCalled();
  apple.ask.mockResolvedValueOnce({ idToken: 'token', name: 'Maya Chen' });
  await user.click(await screen.findByRole('button', { name: 'Continue with Apple' }));
  expect(apple.ask).toHaveBeenLastCalledWith('h');
  expect(auth.apple).toHaveBeenCalledWith('token', 'r', 'Maya Chen');
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test('Apple stays hidden until its Services ID is set', async () => {
  open();
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Continue with Apple' })).toBeNull();
});

test('a link that names a role is remembered for the first sign-up question; the plain page forgets it', () => {
  const { unmount } = open('/login/expert');
  expect(auth.hint).toHaveBeenLastCalledWith('expert');
  unmount();
  open('/login');
  expect(auth.hint).toHaveBeenLastCalledWith(null);
});

test.each([
  ['participant', 'Sign up as a participant'],
  ['expert', 'Sign up as an expert'],
  ['volunteer', 'Sign up as a volunteer'],
  ['attendee', 'Sign up as a spectator'],
])('from the %s button, the page is headed: %s', (role, heading) => {
  open(`/login/${role}`);
  expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
});

test('only volunteer sign-up sends parents to EAF first', () => {
  const { unmount } = open('/login/volunteer');
  expect(screen.getByRole('link', { name: /Sign up with EAF first/ })).toHaveAttribute('href', EAF_VOLUNTEER_URL);
  unmount();
  open('/login/expert');
  expect(screen.queryByRole('link', { name: /Sign up with EAF first/ })).toBeNull();
});

test('signed in with sign-up unfinished, a role button remembers the new role', () => {
  auth.state = { session: {}, profile: { role: 'participant', profile_setup_complete: false }, signInError: null };
  open('/login/volunteer');
  expect(auth.hint).toHaveBeenLastCalledWith('volunteer');
  expect(screen.getByText('Home page')).toBeInTheDocument();
});

test('signed in: the same role goes Home, another role offers Change role', () => {
  auth.state = { session: {}, profile: { role: 'participant', profile_setup_complete: true }, signInError: null };
  const { unmount } = open('/login/participant');
  expect(screen.getByText('Home page')).toBeInTheDocument();
  unmount();
  open('/login/expert');
  expect(screen.getByText('Change to Expert')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
});

test('a sign-in that did not finish says why', () => {
  auth.state.signInError = "Sign-in didn't finish. Try again, or use your email.";
  open();
  expect(screen.getByRole('alert')).toHaveTextContent("Sign-in didn't finish.");
});

test('with email codes off, only the organizer link keeps email', async () => {
  flags.emailCode = false;
  const { unmount } = open();
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Continue with email' })).toBeNull();
  unmount();
  open('/login/admin');
  expect(screen.getByRole('button', { name: 'Continue with email' })).toBeInTheDocument();
});

test('people are told what they agree to', async () => {
  open();
  expect(await screen.findByText(/^By continuing, you agree .*to get emails and notifications about your account/)).toBeInTheDocument();
});
