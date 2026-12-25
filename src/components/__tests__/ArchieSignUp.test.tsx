import type { ReactNode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProfileSetupPage from '../../pages/ProfileSetupPage';
import { agreementFor, CODE_OF_CONDUCT } from '../../models/codeOfConduct';
import { SCHOOL_PICKER_ORDER } from '../../models/schools';

// Sign-up with Archie, through the real page: the same questions and wording
// as the app's archie_onboarding_screen.dart.
const state = vi.hoisted(() => ({
  role: 'participant',
  onboarding: true,
  name: '',
  meta: {} as Record<string, unknown>,
  identities: [] as unknown[],
  conduct: undefined as undefined | { code_of_conduct_version: string | null },
  extra: {} as Record<string, unknown>,
  details: {} as Record<string, string>,
  save: vi.fn(),
  refresh: vi.fn(),
  // The shared archie_questions table.
  questions: { data: [] as { id: string; question: string }[] | null, error: null as null | { message: string } },
}));
vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { from: () => ({ select: async () => state.questions }) },
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({
  session: { user: { id: 'user-1', email: 'maya@example.com', user_metadata: state.meta, identities: state.identities } },
  profile: {
    id: 'user-1', name: state.name, email: 'maya@example.com', role: state.role,
    profile_setup_complete: !state.onboarding, details: state.details, ...state.conduct, ...state.extra,
  },
  loadingProfile: false,
  refreshProfile: state.refresh,
}) }));
vi.mock('../ExpertPhotoInput', () => ({ default: () => <p>Headshot picker</p> }));
vi.mock('../AuthLayout', () => ({
  default: ({ children, backLabel }: { children: ReactNode; backLabel: string }) => <><span>{backLabel}</span>{children}</>,
  AUTH_ENTER: '',
  authStagger: () => ({}),
}));
vi.mock('../../services/auth', () => ({
  needsProfileSetup: () => state.onboarding,
  saveProfileDetails: (...args: unknown[]) => state.save(...args),
  agreeToCodeOfConduct: vi.fn(),
  signOut: vi.fn(),
}));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  state.role = 'participant';
  state.onboarding = true;
  state.name = '';
  state.meta = { full_name: 'Maya Chen' };
  state.identities = [];
  state.conduct = undefined;
  state.extra = {};
  state.details = {};
  state.questions = { data: [], error: null };
  state.save.mockResolvedValue(undefined);
  state.refresh.mockResolvedValue(undefined);
});

const renderPage = () => render(<MemoryRouter><ProfileSetupPage /></MemoryRouter>);
const archieSays = (text: string) => expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === text)).toBeInTheDocument();
const next = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Continue' }));

test('Archie asks for the full name first, filled in from Google, then greets them by first name', async () => {
  const user = userEvent.setup();
  renderPage();
  archieSays("Hi there! Let's get your experience for the Emerald Summit '27 started. What is your full name?");
  expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('Maya Chen');
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  await next(user);
  archieSays('Hi Maya! Which school do you go to?');
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
});

test.each(['participant', 'attendee', 'expert', 'volunteer', 'admin'])(
  'the name from Google or LinkedIn is filled in for a new %s, and the agreement step does not ask for it again', (role) => {
    state.role = role;
    const { unmount } = renderPage();
    expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('Maya Chen');
    // Experts are thanked for signing up; everyone else gets the usual hello.
    archieSays(role === 'expert'
      ? "Hi there. Thank you for choosing to serve as an expert for the Emerald Summit '27. Let's get your experience started. What is your full name?"
      : "Hi there! Let's get your experience for the Emerald Summit '27 started. What is your full name?");
    unmount();
    // The answers are saved; only the agreement is left.
    state.onboarding = false;
    state.name = 'Maya Chen';
    state.details = { school: 'Emerald High School', grade: '10', phone: '9255550100' };
    state.conduct = { code_of_conduct_version: null };
    renderPage();
    expect(screen.getByRole('button', { name: 'Agree and continue' })).toBeInTheDocument();
    expect(screen.queryByText('Your Info')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

test.each([
  ['LinkedIn given and family name', { given_name: 'Maya', family_name: 'Chen' }, []],
  ['Google connected to an account made with an emailed code', {}, [
    { provider: 'email', identity_data: { email: 'maya@example.com' } },
    { provider: 'google', identity_data: { full_name: 'Maya Chen' } },
  ]],
])('the name is found from: %s', (_, meta, identities) => {
  state.meta = meta;
  state.identities = identities;
  renderPage();
  expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('Maya Chen');
});

test('the questions come from the shared table; a blank or missing row keeps the built-in words', async () => {
  state.role = 'expert';
  state.questions.data = [
    { id: 'name_expert', question: 'Welcome, expert. Your full name?' },
    { id: 'greeting', question: 'Hello {name},' },
    { id: 'title', question: '  what do you do for work?  ' },
    { id: 'company', question: ' ' },
    { id: 'something_else', question: 'Never shown' },
  ];
  const user = userEvent.setup();
  renderPage();
  await waitFor(() => archieSays('Welcome, expert. Your full name?'));
  await next(user);
  archieSays('Hello Maya, what do you do for work?');
  await user.type(screen.getByRole('textbox'), 'Engineer');
  await next(user);
  archieSays('Where do you work?');
});

test('with the table out of reach, Archie still asks in the built-in words', async () => {
  state.questions = { data: null, error: { message: 'offline' } };
  const user = userEvent.setup();
  renderPage();
  await next(user);
  archieSays('Hi Maya! Which school do you go to?');
});

test('a blank name kept from an earlier visit does not hide the one Google gives', () => {
  state.meta = {};
  const { unmount } = renderPage();
  expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('');
  unmount();
  state.meta = { full_name: 'Maya Chen' };
  renderPage();
  expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('Maya Chen');
});

test('the name is required, and the next question uses the name they typed', async () => {
  state.meta = {};
  const user = userEvent.setup();
  renderPage();
  const name = screen.getByRole('textbox', { name: 'Full name' });
  expect(name).toHaveValue('');
  await next(user);
  expect(screen.getByRole('alert')).toHaveTextContent('Please enter your name.');
  await user.type(name, 'Jordan Lee');
  await next(user);
  archieSays('Hi Jordan! Which school do you go to?');
});

test('a participant answers one question per screen, skips the optional phone, and it is saved', async () => {
  const user = userEvent.setup();
  renderPage();
  await next(user);
  // Emerald High is first in the list.
  expect(SCHOOL_PICKER_ORDER[0].name).toBe('Emerald High School');
  const school = screen.getByLabelText('School');
  expect(school.querySelectorAll('option')[1]).toHaveValue('Emerald High School');
  await next(user);
  expect(screen.getByRole('alert')).toHaveTextContent('Please answer "School".');
  await user.selectOptions(school, 'Emerald High School');
  await next(user);
  archieSays('What grade are you in?');
  await user.selectOptions(screen.getByLabelText('Grade'), '10');
  await next(user);
  archieSays('Want to add a mobile number? It is optional.');
  // Back keeps the answers.
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByLabelText('Grade')).toHaveValue('10');
  await next(user);
  await user.click(screen.getByRole('button', { name: 'Skip' }));
  expect(state.save).toHaveBeenCalledWith('Maya Chen', { school: 'Emerald High School', grade: '10', phone: '' }, true);
  expect(state.refresh).toHaveBeenCalled();
});

test('a volunteer must give a mobile number', async () => {
  state.role = 'volunteer';
  const user = userEvent.setup();
  renderPage();
  await next(user);
  archieSays("Hi Maya! What's your mobile number? Organizers use it on Summit day.");
  await next(user);
  expect(screen.getByRole('alert')).toHaveTextContent('Mobile number is required.');
  expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
});

test('an expert is asked the same questions as in the app, then for a headshot', async () => {
  state.role = 'expert';
  state.extra = { beamentor_submitted_at: null };
  const user = userEvent.setup();
  renderPage();
  await next(user);
  archieSays("Hi Maya! What's your job title?");
  await user.type(screen.getByLabelText('Job title'), 'Producer');
  await next(user);
  archieSays('Where do you work?');
  await user.type(screen.getByLabelText('Company or organization'), 'Blue Note Studio');
  await next(user);
  archieSays("What's your area of expertise?");
  await user.type(screen.getByLabelText('Area of expertise'), 'Music production');
  await next(user);
  archieSays('Tell students about yourself. Please enter your bio.');
  await user.type(screen.getByLabelText('Bio'), 'I record bands.');
  await next(user);
  archieSays('Want to add a mobile number? It is optional.');
  await user.click(screen.getByRole('button', { name: 'Skip' }));
  archieSays("Add a headshot so students can recognize you. You can skip this and add one later in the 'Edit profile' section.");
  expect(screen.getByText('Headshot picker')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Skip for now' }));
  expect(state.save).toHaveBeenCalledWith('Maya Chen', {
    title: 'Producer', company: 'Blue Note Studio', expertise: 'Music production', bio: 'I record bands.', phone: '', photo_url: '',
  }, true);
});

test('spectators are asked for their student\'s school and told all ages are welcome', async () => {
  state.role = 'attendee';
  const user = userEvent.setup();
  renderPage();
  await next(user);
  archieSays("Hi Maya! Which school is your student at? If you're a student, pick your own.");
  expect(screen.getByText(/Curious minds of all ages are welcome/)).toBeInTheDocument();
});

test('progress survives leaving the page and coming back', async () => {
  state.role = 'expert';
  state.extra = { beamentor_submitted_at: null };
  const user = userEvent.setup();
  const { unmount } = renderPage();
  await next(user);
  await user.type(screen.getByLabelText('Job title'), 'Producer');
  await next(user);
  unmount();
  renderPage();
  archieSays('Where do you work?');
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByLabelText('Job title')).toHaveValue('Producer');
});

test('a failed save says so and stays on the last question', async () => {
  state.save.mockRejectedValue(new Error('offline'));
  state.role = 'attendee';
  const user = userEvent.setup();
  renderPage();
  await next(user);
  await user.selectOptions(screen.getByLabelText('School'), 'Emerald High School');
  await next(user);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your profile. Please try again.');
  expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
});

test('an older account sees the Code of Conduct on its own, with no sign-up bar', () => {
  state.onboarding = false;
  state.name = 'Maya Chen';
  state.details = { school: 'Emerald High School', grade: '10' };
  state.conduct = { code_of_conduct_version: null };
  renderPage();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: CODE_OF_CONDUCT.checkbox })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Agree and continue' })).toBeInTheDocument();
});

test.each([
  ['participant', 'Pick tracks page'],
  ['attendee', 'Pick tracks page'],
  ['volunteer', 'Pick tracks page'],
  ['expert', 'Home page'],
])('once a new %s agrees to the Code of Conduct, sign-up goes on to: %s', async (role, page) => {
  state.role = role;
  state.details = { school: 'Emerald High School', grade: '10', phone: '9255550100', title: 'Engineer', company: 'Lab', expertise: 'Robotics', bio: 'Builds robots.' };
  state.conduct = { code_of_conduct_version: null };
  // The server's copy after each save.
  state.save.mockImplementation(async () => { state.onboarding = false; });
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <Routes>
        <Route path="/profile" element={<ProfileSetupPage />} />
        <Route path="/pick-tracks" element={<p>Pick tracks page</p>} />
        <Route path="/home" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  while (screen.queryByAltText('Archie')) await next(user);
  // The bar carries on, with the agreement and later steps still to fill.
  const bar = screen.getByRole('progressbar');
  expect(Number(bar.getAttribute('aria-valuenow'))).toBeLessThan(Number(bar.getAttribute('aria-valuemax')) - 1);
  // The page is titled by the agreement, with no count of steps left.
  expect(screen.getByRole('heading', { level: 1, name: agreementFor(role).name })).toBeInTheDocument();
  expect(screen.queryByText(/last step|steps left/i)).toBeNull();
  await user.click(screen.getByRole('checkbox', { name: agreementFor(role).checkbox }));
  const photo = screen.queryAllByRole('radio');
  if (photo.length) await user.click(photo[0]);
  await user.click(screen.getByRole('button', { name: 'Agree and continue' }));
  expect(await screen.findByText(page)).toBeInTheDocument();
});

test('an account from before that only agrees to the Code of Conduct goes Home', async () => {
  state.onboarding = false;
  state.name = 'Maya Chen';
  state.details = { school: 'Emerald High School', grade: '10' };
  state.conduct = { code_of_conduct_version: null };
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <Routes>
        <Route path="/profile" element={<ProfileSetupPage />} />
        <Route path="/home" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  await user.click(screen.getByRole('checkbox', { name: CODE_OF_CONDUCT.checkbox }));
  const photo = screen.queryAllByRole('radio');
  if (photo.length) await user.click(photo[0]);
  await user.click(screen.getByRole('button', { name: 'Agree and continue' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test("an 8th grader is asked for a parent's details, and they are saved", async () => {
  const user = userEvent.setup();
  renderPage();
  await next(user);
  await user.selectOptions(screen.getByRole('combobox'), SCHOOL_PICKER_ORDER[0].name);
  await next(user);
  await user.selectOptions(screen.getByRole('combobox'), '8');
  await next(user);
  archieSays("Since you're in 8th grade, we need a parent or guardian's details. What is their full name?");
  // Required: no Skip.
  expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
  await user.type(screen.getByRole('textbox'), 'Ana Chen');
  await next(user);
  await user.type(screen.getByRole('textbox'), '925');
  await next(user);
  expect(screen.getByRole('alert')).toHaveTextContent('10-digit');
  await user.type(screen.getByRole('textbox'), '555-0100');
  await next(user);
  await user.type(screen.getByRole('textbox'), 'ana@example.com');
  await next(user);
  await user.click(screen.getByRole('button', { name: 'Skip' }));
  await waitFor(() => expect(state.save).toHaveBeenCalledWith('Maya Chen', {
    school: SCHOOL_PICKER_ORDER[0].name, grade: '8', phone: '',
    parent_name: 'Ana Chen', parent_phone: '9255550100', parent_email: 'ana@example.com',
  }, true));
});
