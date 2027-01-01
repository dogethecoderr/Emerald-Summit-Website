import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ExpertTracksPage from '../ExpertTracksPage';
import { MOCK_SESSIONS, type Session } from '../../models/sessions';
import { setSiteSwitchesForTests } from '../../services/siteSwitches';

const state = vi.hoisted(() => ({
  profile: {} as Record<string, unknown>,
  refresh: vi.fn(),
  toggle: vi.fn(),
  saveLinkedIn: vi.fn(),
  reload: vi.fn(),
  expertSchedule: [] as string[],
  spectating: [] as string[],
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({
  session: { user: { id: 'user-1' } },
  profile: state.profile,
  loadingProfile: false,
  refreshProfile: state.refresh,
}) }));
vi.mock('../../context/ScheduleContext', () => ({ useSchedule: () => ({
  loading: false,
  expertSchedule: state.expertSchedule,
  mySchedule: [],
  spectating: state.spectating,
  volunteerSchedule: [],
  reload: state.reload,
}) }));
vi.mock('../../components/AuthLayout', () => ({
  default: ({ children, backLabel, onBack }: { children: ReactNode; backLabel: string; onBack: () => void }) => (
    <><button type="button" onClick={onBack}>{backLabel}</button>{children}</>
  ),
  AUTH_ENTER: '',
  authStagger: () => ({}),
}));
vi.mock('../../services/auth', () => ({
  needsProfileSetup: () => false,
  saveExpertLinkedIn: (v: unknown) => state.saveLinkedIn(v),
}));
vi.mock('../../services/sessionRegistration', () => ({
  toggleRegistration: (id: string, opts: unknown) => state.toggle(id, opts),
}));

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const track = (id: string, title: string, start: string, end: string, more: Partial<Session> = {}): Session => ({
  id, title, track: 'techverse', speaker: '', time: start, location: '', duration: '60 min', description: '',
  capacity: 30, enrolled: 1, start, end, ...more,
} as Session);

let saved: Session[] = [];
beforeEach(async () => {
  vi.clearAllMocks();
  const { GUEST_EXPERT_POLICY } = await import('../../models/codeOfConduct');
  state.profile = {
    id: 'user-1', role: 'expert', expert_status: 'approved', profile_setup_complete: true,
    code_of_conduct_version: GUEST_EXPERT_POLICY.version,
    beamentor_submitted_at: '2026-12-19T10:00:00Z', beamentor_verified_at: null,
    // Opens in TechVerse.
    details: { expertise: 'Software engineering' },
  };
  state.expertSchedule = [];
  state.spectating = [];
  state.toggle.mockResolvedValue({ outcome: 'added', teamCode: null, projectName: null });
  state.saveLinkedIn.mockResolvedValue(undefined);
  state.reload.mockResolvedValue(undefined);
  setSiteSwitchesForTests({ registrationOpen: true, showTimes: true, scheduleConflictsOn: true, loaded: true });
  saved = MOCK_SESSIONS.splice(0, MOCK_SESSIONS.length,
    track('s1', 'Marketing', '12:45', '14:15'),
    track('s2', 'AI Playground', '12:45', '14:15'),
    track('s3', 'Psychology', '14:15', '15:00', { track: 'biosphere' }),
    track('s4', 'Mock Trial', '11:00', '11:30', { enrolled: 30 }),
  );
});
afterEach(() => {
  MOCK_SESSIONS.splice(0, MOCK_SESSIONS.length, ...saved);
  setSiteSwitchesForTests(null);
});

const renderPage = () => render(
  <MemoryRouter initialEntries={['/expert/tracks']}>
    <Routes>
      <Route path="/expert/tracks" element={<ExpertTracksPage />} />
      <Route path="/home" element={<div>Home page</div>} />
    </Routes>
  </MemoryRouter>,
);

test('an expert picks tracks at sign-up, answers the LinkedIn question once, and each is added as an expert', async () => {
  const user = userEvent.setup();
  renderPage();
  expect(screen.getByRole('heading', { name: 'Pick your tracks' })).toBeInTheDocument();
  // Full tracks can't be picked.
  expect(screen.getByRole('checkbox', { name: 'Mock Trial' })).toBeDisabled();
  expect(screen.getByText(/Full/)).toBeInTheDocument();

  await user.click(screen.getByRole('checkbox', { name: 'Marketing' }));
  // A track at the same time is greyed out, and says why.
  expect(screen.getByRole('checkbox', { name: 'AI Playground' })).toBeDisabled();
  expect(screen.getByText(/Overlaps with Marketing/)).toBeInTheDocument();
  // BioSphere's tracks are under the other disciplines.
  expect(screen.queryByRole('checkbox', { name: 'Psychology' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Tracks in other disciplines/ }));
  await user.click(screen.getByRole('checkbox', { name: 'Psychology' }));
  expect(screen.getByText('2 picked')).toBeInTheDocument();

  // The LinkedIn question must be answered before adding.
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(state.toggle).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: /No/ }));
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));

  expect(state.saveLinkedIn).toHaveBeenCalledWith(expect.objectContaining({ linkedin_visible: 'no' }));
  expect(state.toggle).toHaveBeenCalledWith('s1', { add: true, type: 'expert' });
  expect(state.toggle).toHaveBeenCalledWith('s3', { add: true, type: 'expert' });
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test('a track the server refuses is listed with the reason, and the rest stay picked', async () => {
  state.toggle.mockImplementation(async (id: string) => (id === 's3'
    ? { outcome: 'full' }
    : { outcome: 'added', teamCode: null, projectName: null }));
  state.profile = { ...state.profile, details: { expertise: 'Software engineering', linkedin_visible: 'no' } };
  const user = userEvent.setup();
  renderPage();
  await user.click(screen.getByRole('checkbox', { name: 'Marketing' }));
  await user.click(screen.getByRole('button', { name: /Tracks in other disciplines/ }));
  await user.click(screen.getByRole('checkbox', { name: 'Psychology' }));
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(await screen.findByText(/Some tracks could not be saved/)).toBeInTheDocument();
  expect(screen.getByText('Psychology: This track is full.')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Marketing' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Psychology' })).not.toBeChecked();
  expect(screen.queryByText('Home page')).not.toBeInTheDocument();
});

test('coming back later shows their tracks ticked, and unticking one removes it', async () => {
  state.expertSchedule = ['s1'];
  const user = userEvent.setup();
  renderPage();
  expect(screen.getByRole('checkbox', { name: 'Marketing' })).toBeChecked();
  await user.click(screen.getByRole('checkbox', { name: 'Marketing' }));
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(state.toggle).toHaveBeenCalledWith('s1', { add: false });
  expect(state.saveLinkedIn).not.toHaveBeenCalled();
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test('Skip for now goes to the app without adding anything', async () => {
  const user = userEvent.setup();
  renderPage();
  await user.click(screen.getByRole('checkbox', { name: 'Marketing' }));
  await user.click(screen.getByRole('button', { name: 'Skip for now' }));
  expect(state.toggle).not.toHaveBeenCalled();
  expect(screen.getByText('Home page')).toBeInTheDocument();
});

test('while registration is closed it says so and lets them continue', async () => {
  setSiteSwitchesForTests({ registrationOpen: false, loaded: true });
  const user = userEvent.setup();
  renderPage();
  expect(screen.getByText(/Track sign-up is closed right now/)).toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(screen.getByText('Home page')).toBeInTheDocument();
});

test('an expert who has not ticked BeAMentor is sent back to it', () => {
  state.profile = { ...state.profile, beamentor_submitted_at: null };
  render(
    <MemoryRouter initialEntries={['/expert/tracks']}>
      <Routes>
        <Route path="/expert/tracks" element={<ExpertTracksPage />} />
        <Route path="/expert/beamentor" element={<div>BeAMentor step</div>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText('BeAMentor step')).toBeInTheDocument();
});

test('it opens in the discipline their area of expertise points to, in its colors', async () => {
  const user = userEvent.setup();
  renderPage();
  expect(screen.getByText('Your discipline')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'TechVerse' })).toBeInTheDocument();
  expect(screen.getByText('Based on your area of expertise: Software engineering')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Tracks in TechVerse' })).toBeInTheDocument();

  // New to the Summit: how it works sits above, on step 2.
  expect(screen.getByRole('heading', { name: 'How the Summit works' })).toBeInTheDocument();
  expect(screen.getByText('Choose some tracks').closest('li')).toHaveAttribute('aria-current', 'step');
  // Top to bottom, the same as the app.
  const order = [
    screen.getByRole('heading', { name: 'How the Summit works' }),
    screen.getByText('Your discipline'),
    screen.getByRole('button', { name: 'Not your discipline? Choose another' }),
    screen.getByRole('heading', { name: 'Tracks in TechVerse' }),
  ];
  order.slice(1).forEach((el, i) => {
    expect(order[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  // They can still choose another.
  await user.click(screen.getByRole('button', { name: 'Not your discipline? Choose another' }));
  expect(screen.getByRole('heading', { name: 'Which discipline fits you best?' })).toBeInTheDocument();
  // The diagram was already shown, so it doesn't come back.
  expect(screen.queryByText('How the Summit works')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^BioSphere/ }));
  expect(screen.getByRole('heading', { name: 'Tracks in BioSphere' })).toBeInTheDocument();
  expect(screen.queryByText('How the Summit works')).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Psychology' })).toBeInTheDocument();
});

test('where their tracks already are wins', () => {
  state.expertSchedule = ['s3'];
  renderPage();
  expect(screen.getByRole('heading', { name: 'Tracks in BioSphere' })).toBeInTheDocument();
  expect(screen.getByText('Where your tracks are')).toBeInTheDocument();
});

test('answers naming two disciplines ask first, with both marked', () => {
  state.profile = { ...state.profile, details: { expertise: 'Music and marketing', title: 'Founder' } };
  renderPage();
  expect(screen.getByRole('heading', { name: 'Which discipline fits you best?' })).toBeInTheDocument();
  expect(screen.getAllByText('Fits your profile')).toHaveLength(2);
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

test('answers it cannot place ask without guessing', async () => {
  state.profile = { ...state.profile, details: { expertise: 'Leadership', title: 'Director' } };
  renderPage();
  expect(screen.getByRole('heading', { name: 'Which discipline fits you best?' })).toBeInTheDocument();
  expect(screen.getByText('Choose a discipline').closest('li')).toHaveAttribute('aria-current', 'step');
  expect(screen.queryByText('Fits your profile')).not.toBeInTheDocument();
  // Shown on the choice, so not again on the tracks.
  await userEvent.setup().click(screen.getByRole('button', { name: /^BioSphere/ }));
  expect(screen.getByRole('heading', { name: 'Tracks in BioSphere' })).toBeInTheDocument();
  expect(screen.queryByText('How the Summit works')).not.toBeInTheDocument();
});
