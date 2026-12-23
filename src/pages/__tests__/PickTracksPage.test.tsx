import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PickTracksPage from '../PickTracksPage';
import { MOCK_SESSIONS, type Session } from '../../models/sessions';
import { pendingPage } from '../../lib/returnAfterSignUp';
import { setSiteSwitchesForTests } from '../../services/siteSwitches';

const state = vi.hoisted(() => ({
  profile: {} as Record<string, unknown> | null,
  signedIn: true,
  toggle: vi.fn(),
  reload: vi.fn(),
  mySchedule: [] as string[],
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({
  session: state.signedIn ? { user: { id: 'user-1' } } : null, profile: state.profile, loadingProfile: false, refreshProfile: vi.fn(),
}) }));
vi.mock('../../context/ScheduleContext', () => ({ useSchedule: () => ({
  loading: false, expertSchedule: [], mySchedule: state.mySchedule, spectating: [], volunteerSchedule: [], reload: state.reload,
}) }));
vi.mock('../../components/AuthLayout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
  AUTH_ENTER: '',
  authStagger: () => ({}),
}));
vi.mock('../../services/auth', () => ({ needsProfileSetup: () => false }));
vi.mock('../../services/sessionRegistration', () => ({
  toggleRegistration: (id: string, opts: unknown) => state.toggle(id, opts),
  findTeam: vi.fn(),
}));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const track = (id: string, title: string, start: string, end: string, more: Partial<Session> = {}): Session => ({
  id, title, track: 'techverse', speaker: '', time: start, location: '', duration: '60 min', description: '',
  capacity: 30, enrolled: 1, start, end, ...more,
} as Session);

let saved: Session[] = [];
beforeEach(() => {
  vi.clearAllMocks();
  state.profile = { id: 'user-1', role: 'participant', profile_setup_complete: true, details: { school: 'Emerald High School', grade: '11' } };
  state.mySchedule = [];
  state.toggle.mockResolvedValue({ outcome: 'added', teamCode: null, projectName: null });
  state.reload.mockResolvedValue(undefined);
  setSiteSwitchesForTests({ registrationOpen: true, showTimes: true, scheduleConflictsOn: true, loaded: true });
  saved = MOCK_SESSIONS.splice(0, MOCK_SESSIONS.length,
    track('ai', 'AI Playground', '12:45', '14:15'),
    track('chat', 'Fireside Chat', '10:30', '11:00', { spectateOnly: true }),
    track('cad', 'CADathon', '09:30', '10:30', { askQuestions: false }),
  );
});
afterEach(() => {
  MOCK_SESSIONS.splice(0, MOCK_SESSIONS.length, ...saved);
  setSiteSwitchesForTests(null);
});

const openTechVerse = async (user: ReturnType<typeof userEvent.setup>) => {
  render(
    <MemoryRouter initialEntries={['/pick-tracks']}>
      <Routes>
        <Route path="/pick-tracks" element={<PickTracksPage />} />
        <Route path="/expert/tracks" element={<div>Expert tracks</div>} />
        <Route path="/home" element={<div>Home page</div>} />
      </Routes>
    </MemoryRouter>,
  );
  await user.click(screen.getByRole('button', { name: /TechVerse/ }));
};
const pick = (user: ReturnType<typeof userEvent.setup>, title: string) => user.click(screen.getByRole('checkbox', { name: title }));
const joinOf = (title: string) => within(screen.getByRole('radiogroup', { name: `How to join ${title}` }));

test.each(['participant', 'volunteer', 'admin'])('a %s starts on Participate, answers the project questions, and it is saved', async (role) => {
  state.profile = { ...state.profile, role, details: { school: 'Emerald High School', grade: '11', phone: '9255550100' } };
  const user = userEvent.setup();
  await openTechVerse(user);
  await pick(user, 'AI Playground');
  expect(joinOf('AI Playground').getByRole('radio', { name: 'Participate' })).toBeChecked();
  await user.click(screen.getByRole('button', { name: 'Continue' }));

  const form = within(await screen.findByRole('dialog'));
  await user.click(form.getByRole('radio', { name: 'Solo' }));
  await user.type(form.getByLabelText('What is your project name?'), 'Rain Garden');
  await user.click(form.getByRole('button', { name: 'Confirm and add' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(state.toggle).toHaveBeenCalledTimes(1);
  expect(state.toggle).toHaveBeenCalledWith('ai', { add: true, type: 'participant', answers: {}, project: { action: 'solo', projectName: 'Rain Garden' } });
});

test('switching to Spectate asks nothing, and a spectate-only track says why', async () => {
  const user = userEvent.setup();
  await openTechVerse(user);
  await pick(user, 'AI Playground');
  await user.click(joinOf('AI Playground').getByRole('radio', { name: 'Spectate' }));
  await pick(user, 'Fireside Chat');
  expect(joinOf('Fireside Chat').getByRole('radio', { name: 'Participate' })).toBeDisabled();
  expect(screen.getByText('This track is spectate only.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(state.toggle.mock.calls.map(([id, o]) => [id, o.type])).toEqual([['ai', 'spectator'], ['chat', 'spectator']]);
});

test('someone with no project yet can spectate from the questions instead', async () => {
  const user = userEvent.setup();
  await openTechVerse(user);
  await pick(user, 'AI Playground');
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await user.click(await screen.findByRole('button', { name: 'Spectate instead' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(state.toggle.mock.calls[0][1]).toMatchObject({ type: 'spectator', project: undefined });
});

test('a track with its questions off is participated in straight away', async () => {
  const user = userEvent.setup();
  await openTechVerse(user);
  await pick(user, 'CADathon');
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(state.toggle).toHaveBeenCalledWith('cad', { add: true, type: 'participant', answers: undefined, project: undefined });
});

test('an 8th grader spectates a track they cannot participate in, with no switch', async () => {
  state.profile = { ...state.profile, details: { school: 'Emerald High School', grade: '8' } };
  const user = userEvent.setup();
  await openTechVerse(user);
  await pick(user, 'AI Playground');
  expect(screen.getByText("You'll spectate this track.")).toBeInTheDocument();
  expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  expect(screen.queryByText(/8th grader/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(state.toggle.mock.calls[0][1]).toMatchObject({ type: 'spectator' });
});

test('spectators get no choice: every track is spectated', async () => {
  state.profile = { ...state.profile, role: 'attendee' };
  const user = userEvent.setup();
  await openTechVerse(user);
  expect(screen.getByText("Pick the tracks you'd like to watch. You can always change this later.")).toBeInTheDocument();
  await pick(user, 'AI Playground');
  expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(state.toggle.mock.calls[0]).toEqual(['ai', { add: true, type: 'spectator', answers: undefined, project: undefined }]);
});

test('a new team gets its code before leaving, and a refused track says why', async () => {
  state.toggle.mockImplementation(async (id: string) => (id === 'ai'
    ? { outcome: 'added', teamCode: 'TV4821', projectName: 'Rain Garden' }
    : { outcome: 'full' }));
  const user = userEvent.setup();
  await openTechVerse(user);
  await pick(user, 'AI Playground');
  await pick(user, 'CADathon');
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  const form = within(await screen.findByRole('dialog'));
  await user.click(form.getByRole('radio', { name: 'Team' }));
  await user.click(form.getByRole('radio', { name: 'Create' }));
  await user.type(form.getByLabelText('What is your project name?'), 'Rain Garden');
  await user.click(form.getByRole('button', { name: 'Confirm and add' }));
  expect(await screen.findByText('Your team code')).toBeInTheDocument();
  expect(screen.getByText(/TV4821/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('alert')).toHaveTextContent('CADathon: This track is full.');
  expect(screen.queryByText('Home page')).not.toBeInTheDocument();
});

test('a lost connection keeps only the tracks that were not saved', async () => {
  state.toggle.mockResolvedValueOnce({ outcome: 'added', teamCode: null }).mockRejectedValueOnce(new Error('offline'));
  const user = userEvent.setup();
  await openTechVerse(user);
  await pick(user, 'CADathon');
  await pick(user, 'Fireside Chat');
  await user.click(screen.getByRole('button', { name: 'Continue to the app' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save all of your tracks.");
  expect(screen.getByRole('checkbox', { name: 'Fireside Chat' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'CADathon' })).not.toBeChecked();
});

test('tracks already on their day are left alone, and it can be skipped', async () => {
  state.mySchedule = ['ai'];
  const user = userEvent.setup();
  await openTechVerse(user);
  expect(screen.getByRole('checkbox', { name: 'AI Playground' })).toBeDisabled();
  expect(screen.getByText('Already on your day')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Skip for now' }));
  expect(screen.getByText('Home page')).toBeInTheDocument();
  expect(state.toggle).not.toHaveBeenCalled();
});

test('How the Summit works shows while choosing a discipline, and not again on the tracks', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><PickTracksPage /></MemoryRouter>);
  expect(screen.getByText('How the Summit works')).toBeInTheDocument();
  expect(screen.getByText(/Watch and follow along. No project needed/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /TechVerse/ }));
  expect(screen.queryByText('How the Summit works')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Choose another discipline' }));
  expect(screen.queryByText('How the Summit works')).not.toBeInTheDocument();
});

test('while registration is closed it only says so', async () => {
  setSiteSwitchesForTests({ registrationOpen: false, loaded: true });
  render(<MemoryRouter><PickTracksPage /></MemoryRouter>);
  expect(screen.getByText(/Track sign-up is not open yet/)).toBeInTheDocument();
  expect(screen.queryByText('How the Summit works')).not.toBeInTheDocument();
});

test('Details opens a track\'s description in its card, one at a time, and picks nothing', async () => {
  const user = userEvent.setup();
  MOCK_SESSIONS[0].description = 'Learn about prompt engineering.';
  MOCK_SESSIONS[1].description = 'Ask the experts anything.';
  await openTechVerse(user);
  const ai = screen.getByRole('button', { name: 'Details for AI Playground' });
  expect(screen.getByText('Learn about prompt engineering.')).not.toBeVisible();
  // No description, no Details.
  expect(screen.queryByRole('button', { name: 'Details for CADathon' })).toBeNull();

  await user.click(ai);
  expect(ai).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Learn about prompt engineering.')).toBeVisible();
  await user.click(screen.getByText('Learn about prompt engineering.'));
  expect(screen.getByText('None picked yet')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Details for Fireside Chat' }));
  expect(screen.getByText('Ask the experts anything.')).toBeVisible();
  expect(screen.getByText('Learn about prompt engineering.')).not.toBeVisible();

  // The title still picks the track.
  await user.click(screen.getByText('AI Playground', { selector: 'label' }));
  expect(screen.getByRole('checkbox', { name: 'AI Playground' })).toBeChecked();
});

test('a locked track can still be read', async () => {
  const user = userEvent.setup();
  state.mySchedule = ['ai'];
  MOCK_SESSIONS[0].description = 'Learn about prompt engineering.';
  await openTechVerse(user);
  expect(screen.getByRole('checkbox', { name: 'AI Playground' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Details for AI Playground' }));
  expect(screen.getByText('Learn about prompt engineering.')).toBeVisible();
});

test('opened signed out, it is remembered through sign-in; once here, it is forgotten', async () => {
  const at = () => render(
    <MemoryRouter initialEntries={['/pick-tracks']}>
      <Routes>
        <Route path="/pick-tracks" element={<PickTracksPage />} />
        <Route path="/home" element={<div>Home page</div>} />
      </Routes>
    </MemoryRouter>,
  );
  const profile = state.profile;
  state.signedIn = false;
  state.profile = null;
  const first = at();
  expect(screen.getByText('Home page')).toBeInTheDocument();
  expect(pendingPage()).toBe('/pick-tracks');
  first.unmount();

  state.signedIn = true;
  state.profile = profile;
  at();
  await waitFor(() => expect(pendingPage()).toBeNull());
  expect(screen.queryByText('Home page')).not.toBeInTheDocument();
});
