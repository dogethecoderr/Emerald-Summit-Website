import type { ReactNode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import BeAMentorPage from '../BeAMentorPage';
import ExpertApprovalsPage from '../ExpertApprovalsPage';
import BeamentorBanner from '../../components/BeamentorBanner';
import { BEAMENTOR_CHECKBOX, BEAMENTOR_URL } from '../../models/beamentor';

const state = vi.hoisted(() => ({
  profile: {} as Record<string, unknown>,
  refresh: vi.fn(),
  mark: vi.fn(),
  dashboard: vi.fn(),
  requests: vi.fn(),
  review: vi.fn(),
  updateUser: vi.fn(),
  edit: vi.fn(),
  removeOther: vi.fn(),
  tracks: vi.fn(),
  setTracks: vi.fn(),
  setCleared: vi.fn(),
  meta: {} as Record<string, unknown>,
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({
  session: { user: { id: 'user-1', email: 'expert@example.com', user_metadata: state.meta } },
  profile: state.profile,
  loadingProfile: false,
  refreshProfile: state.refresh,
}) }));
vi.mock('../../components/AuthLayout', () => ({
  default: ({ children, backLabel, onBack }: { children: ReactNode; backLabel: string; onBack: () => void }) => (
    <><button type="button" onClick={onBack}>{backLabel}</button>{children}</>
  ),
  AUTH_ENTER: '',
  authStagger: () => ({}),
}));
vi.mock('../../components/AppShell', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../../hooks/useRequireProfile', () => ({ useRequireRole: () => ({ ready: true, redirect: null, roleName: 'admin' }) }));
vi.mock('../../services/auth', () => ({
  needsProfileSetup: () => false,
  markBeamentorSubmitted: () => state.mark(),
  signOut: vi.fn(),
  expertPhotoProblem: () => null,
  linkedInDetails: () => null,
  uploadExpertPhoto: vi.fn(),
  uploadExpertPhotoFor: vi.fn(),
  importLinkedInPhoto: vi.fn(),
  connectLinkedIn: vi.fn(),
  removeOtherExpertPhotos: (id: string, keep: string | null) => state.removeOther(id, keep),
}));
vi.mock('../../services/organizer', () => ({
  fetchExpertDashboard: () => state.dashboard(),
  fetchExpertRequests: async () => state.requests() ?? [],
  markExpertQueueSeen: async () => {},
  reviewExpert: (id: string, approve: boolean) => state.review(id, approve),
  setBeamentorCleared: (id: string, cleared: boolean) => state.setCleared(id, cleared),
  editExpert: (id: string, name: string, details: unknown) => state.edit(id, name, details),
  fetchExpertTracks: () => state.tracks(),
  setExpertTracks: (id: string, ids: string[]) => state.setTracks(id, ids),
  ADMIN_EXPERT_KEYS: ['title', 'company', 'expertise', 'bio', 'phone', 'photo_url', 'linkedin_visible', 'linkedin_url'],
}));
vi.mock('../../lib/supabase', () => ({ supabase: { auth: {
  updateUser: (a: unknown) => state.updateUser(a),
  // The banner reads the account again; nothing was closed elsewhere.
  getUser: async () => ({ data: { user: { id: 'user-1', user_metadata: {} } }, error: null }),
} } }));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const expert = {
  id: 'user-1', name: 'Dr. Rivera', email: 'expert@example.com', role: 'expert', expert_status: 'pending',
  profile_setup_complete: true, code_of_conduct_version: null,
  beamentor_submitted_at: null, beamentor_verified_at: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  state.mark.mockResolvedValue(undefined);
  state.refresh.mockResolvedValue(undefined);
  state.review.mockResolvedValue(true);
  state.updateUser.mockResolvedValue({ data: {}, error: null });
  state.tracks.mockResolvedValue({});
  state.meta = {};
});

test('the BeAMentor step links to BeAMentor and continues only once the box is ticked', async () => {
  // The Guest Expert Policy is already agreed.
  const { GUEST_EXPERT_POLICY } = await import('../../models/codeOfConduct');
  state.profile = { ...expert, code_of_conduct_version: GUEST_EXPERT_POLICY.version };
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/expert/beamentor']}><Routes>
    <Route path="/expert/beamentor" element={<BeAMentorPage />} />
    <Route path="/expert/tracks" element={<div>Pick your tracks step</div>} />
  </Routes></MemoryRouter>);
  expect(screen.getByRole('link', { name: /Open BeAMentor/ })).toHaveAttribute('href', BEAMENTOR_URL);
  expect(document.body.textContent).not.toMatch(/'2[56]|Summit 2[56]/);
  const go = screen.getByRole('button', { name: 'Continue' });
  expect(go).toBeDisabled();
  expect(screen.getByText('Been a Summit expert before?')).toBeInTheDocument();
  expect(document.body.textContent).toContain('you do not need to apply again');
  await user.click(screen.getByRole('button', { name: 'Skip to the box' }));
  expect(screen.getByRole('checkbox', { name: BEAMENTOR_CHECKBOX })).toHaveFocus();
  await user.click(screen.getByRole('checkbox', { name: BEAMENTOR_CHECKBOX }));
  await user.click(go);
  expect(state.mark).toHaveBeenCalled();
  // Then the last step: picking tracks.
  expect(await screen.findByText('Pick your tracks step')).toBeInTheDocument();
});

test('an expert who signed up from a track goes Home (and so back to that track) instead of picking tracks', async () => {
  const { GUEST_EXPERT_POLICY } = await import('../../models/codeOfConduct');
  const { rememberReturn } = await import('../../lib/returnAfterSignUp');
  rememberReturn('/sessions/s1', 's1', 'Marketing');
  state.profile = { ...expert, code_of_conduct_version: GUEST_EXPERT_POLICY.version };
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/expert/beamentor']}><Routes>
    <Route path="/expert/beamentor" element={<BeAMentorPage />} />
    <Route path="/expert/tracks" element={<div>Pick your tracks step</div>} />
    <Route path="/home" element={<div>Home</div>} />
  </Routes></MemoryRouter>);
  await user.click(screen.getByRole('checkbox', { name: BEAMENTOR_CHECKBOX }));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByText('Home')).toBeInTheDocument();
});

test('Back on the BeAMentor step goes to the expert details, and Sign out is still there', async () => {
  const { GUEST_EXPERT_POLICY } = await import('../../models/codeOfConduct');
  state.profile = { ...expert, code_of_conduct_version: GUEST_EXPERT_POLICY.version };
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/expert/beamentor']}><Routes>
    <Route path="/expert/beamentor" element={<BeAMentorPage />} />
    <Route path="/profile" element={<div>Expert details</div>} />
  </Routes></MemoryRouter>);
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('Expert details')).toBeInTheDocument();
});

test('the waiting banner shows until verified, and the X hides it for good, on the account too', async () => {
  state.profile = { ...expert, expert_status: 'approved', beamentor_submitted_at: '2026-11-21T10:00:00Z' };
  const user = userEvent.setup();
  const { unmount } = render(<MemoryRouter><BeamentorBanner /></MemoryRouter>);
  expect(screen.getByRole('status')).toHaveTextContent('once your profile is verified');
  expect(screen.getByRole('status')).toHaveTextContent('A Summit organizer will check your expert profile next.');
  // No Register button or "Until then" line since Dec 19, 2026.
  expect(screen.getByRole('status')).not.toHaveTextContent('Until then');
  expect(screen.queryByRole('link', { name: 'Register' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(state.updateUser).toHaveBeenCalledWith({ data: { beamentor_banner_dismissed: true } });
  unmount();
  render(<MemoryRouter><BeamentorBanner /></MemoryRouter>);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('a banner closed on another device stays closed here', () => {
  state.meta = { beamentor_banner_dismissed: true };
  state.profile = { ...expert, expert_status: 'approved', beamentor_submitted_at: '2026-11-21T10:00:00Z' };
  render(<MemoryRouter><BeamentorBanner /></MemoryRouter>);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('verified experts see no banner', () => {
  state.profile = { ...expert, expert_status: 'approved', beamentor_submitted_at: '2026-11-21T10:00:00Z', beamentor_verified_at: '2026-11-22T10:00:00Z' };
  render(<MemoryRouter><BeamentorBanner /></MemoryRouter>);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('admins see not-verified experts, verify one, and find them under Verified', async () => {
  state.profile = { id: 'admin-1', role: 'admin' };
  const row = {
    userId: 'e1', fullName: 'Dr. Rivera', email: 'rivera@example.com', expertise: 'Robotics', bio: null, phone: null,
    title: 'Engineer', company: 'Acme', photoUrl: null, requestedAt: null, stage: 'not_verified',
    beamentorSubmittedAt: '2026-11-21T10:00:00Z', verifiedAt: null, verifiedByName: null,
  };
  state.dashboard.mockResolvedValue([row, { ...row, userId: 'e2', fullName: 'Pat Lee', stage: 'verified', verifiedAt: '2026-11-20T10:00:00Z' }]);
  const user = userEvent.setup();
  render(<MemoryRouter><ExpertApprovalsPage /></MemoryRouter>);
  expect(await screen.findByText('Dr. Rivera')).toBeInTheDocument();
  expect(screen.getByText('Engineer · Acme')).toBeInTheDocument();
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Not verified1', 'Verified1']);
  expect(screen.queryByText('Pat Lee')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Verify/ }));
  expect(state.review).toHaveBeenCalledWith('e1', true);
  expect(screen.getByText('Every expert who submitted BeAMentor is verified.')).toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: /^Verified/ }));
  expect(screen.getByText('Dr. Rivera')).toBeInTheDocument();
  expect(screen.getByText('Pat Lee')).toBeInTheDocument();
});

test('experts who stopped at the BeAMentor step are listed under Not verified, with nothing to verify', async () => {
  state.profile = { id: 'admin-1', role: 'admin' };
  const stuck = {
    userId: 'e9', fullName: 'Kim Stuck', email: 'kim@example.com', expertise: 'Design', bio: null, phone: null,
    requestedAt: '2026-12-21T20:00:00Z',
  };
  state.dashboard.mockResolvedValue([{
    ...stuck, userId: 'e1', fullName: 'Dr. Rivera', email: 'rivera@example.com', title: null, company: null, photoUrl: null,
    stage: 'verified', beamentorSubmittedAt: '2026-11-21T10:00:00Z', verifiedAt: '2026-11-22T10:00:00Z', verifiedByName: null,
  }]);
  // Someone who already has a card is not listed twice.
  state.requests.mockReturnValue([stuck, { ...stuck, userId: 'e1', fullName: 'Dr. Rivera' }]);
  const user = userEvent.setup();
  render(<MemoryRouter><ExpertApprovalsPage /></MemoryRouter>);
  const group = await screen.findByRole('region', { name: /No BeAMentor yet/ });
  expect(within(group).getAllByRole('article')).toHaveLength(1);
  expect(within(group).getByText('Kim Stuck')).toBeInTheDocument();
  expect(within(group).getByRole('link', { name: 'kim@example.com' })).toHaveAttribute('href', 'mailto:kim@example.com');
  expect(screen.queryByRole('button', { name: /Verify|Decline/ })).not.toBeInTheDocument();
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Not verified0', 'Verified1']);
  await user.click(screen.getByRole('tab', { name: /^Verified/ }));
  expect(screen.queryByText('Kim Stuck')).not.toBeInTheDocument();
  state.requests.mockReset();
});

test('BeAMentor cleared is its own tick: no Verify, and it ticks and unticks', async () => {
  state.profile = { id: 'admin-1', role: 'admin' };
  const row = {
    userId: 'e1', fullName: 'Dr. Rivera', email: 'rivera@example.com', expertise: null, bio: null, phone: null,
    title: null, company: null, photoUrl: null, requestedAt: null, stage: 'not_verified',
    beamentorSubmittedAt: '2026-11-21T10:00:00Z', verifiedAt: null, verifiedByName: null, clearedAt: null, clearedByName: null,
  };
  state.dashboard.mockResolvedValue([row]);
  state.setCleared.mockResolvedValue(true);
  const user = userEvent.setup();
  render(<MemoryRouter><ExpertApprovalsPage /></MemoryRouter>);
  const tick = await screen.findByRole('checkbox', { name: 'BeAMentor cleared' });
  expect(tick).not.toBeChecked();
  await user.click(tick);
  expect(state.setCleared).toHaveBeenCalledWith('e1', true);
  expect(tick).toBeChecked();
  expect(screen.getByText(/Ticked .* by you/)).toBeInTheDocument();
  // Clearing BeAMentor does not verify them: they stay under Not verified.
  expect(state.review).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: /Verify/ })).toBeInTheDocument();
  await user.click(tick);
  expect(state.setCleared).toHaveBeenLastCalledWith('e1', false);
  expect(tick).not.toBeChecked();
});

test('verifying leaves BeAMentor cleared unticked, and the tick hides before its SQL runs', async () => {
  state.profile = { id: 'admin-1', role: 'admin' };
  const row = {
    userId: 'e1', fullName: 'Dr. Rivera', email: 'rivera@example.com', expertise: null, bio: null, phone: null,
    title: null, company: null, photoUrl: null, requestedAt: null, stage: 'not_verified',
    beamentorSubmittedAt: '2026-11-21T10:00:00Z', verifiedAt: null, verifiedByName: null, clearedAt: null, clearedByName: null,
  };
  const { clearedAt: _c, clearedByName: _n, ...beforeSql } = row;
  state.dashboard.mockResolvedValue([row, { ...beforeSql, userId: 'e2', fullName: 'Pat Lee' }]);
  state.review.mockResolvedValue(true);
  const user = userEvent.setup();
  render(<MemoryRouter><ExpertApprovalsPage /></MemoryRouter>);
  await screen.findByText('Pat Lee');
  expect(screen.getAllByRole('checkbox', { name: 'BeAMentor cleared' })).toHaveLength(1);
  await user.click(screen.getAllByRole('button', { name: /Verify/ })[0]);
  expect(state.review).toHaveBeenCalledWith('e1', true);
  await user.click(screen.getByRole('tab', { name: /^Verified/ }));
  expect(screen.getByText(/Profile verified/)).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'BeAMentor cleared' })).not.toBeChecked();
  expect(state.setCleared).not.toHaveBeenCalled();
});

test('admins edit every field of an expert, name included, before verifying', async () => {
  state.profile = { id: 'admin-1', role: 'admin' };
  const photo = 'https://x.supabase.co/storage/v1/object/public/expert_photos/e1/photo-1.jpg';
  state.dashboard.mockResolvedValue([{
    userId: 'e1', fullName: 'Dr. Rivera', email: 'rivera@example.com', expertise: 'Robotics', bio: 'I build robts', phone: '5551234567',
    title: 'Engneer', company: 'Acme', photoUrl: photo, linkedInVisible: null, linkedInUrl: null, requestedAt: null, stage: 'not_verified',
    beamentorSubmittedAt: '2026-11-21T10:00:00Z', verifiedAt: null, verifiedByName: null,
  }]);
  state.edit.mockResolvedValue(true);
  const user = userEvent.setup();
  render(<MemoryRouter><ExpertApprovalsPage /></MemoryRouter>);
  await user.click(await screen.findByRole('button', { name: /Edit profile/ }));
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('Once you verify them');
  const save = within(dialog).getByRole('button', { name: 'Save' });
  expect(save).toBeDisabled();
  const name = within(dialog).getByLabelText('Full name');
  expect(name).not.toHaveAttribute('readonly');
  await user.clear(name);
  await user.type(name, 'Dr. Ana Rivera');
  const title = within(dialog).getByLabelText('Job title');
  await user.clear(title);
  await user.type(title, 'Engineer');
  const bio = within(dialog).getByLabelText('Bio');
  expect(bio).toHaveValue('I build robts');
  await user.clear(bio);
  await user.type(bio, 'I build robots');
  expect(within(dialog).getByLabelText('Mobile number')).toHaveValue('5551234567');
  await user.click(within(dialog).getByRole('button', { name: 'Remove' }));
  await user.click(within(dialog).getByRole('radio', { name: 'Yes, attach their LinkedIn' }));
  await user.type(within(dialog).getByLabelText('Their LinkedIn profile link'), 'linkedin.com/in/ana-rivera');
  expect(within(dialog).getByLabelText('Email')).toHaveAttribute('readonly');
  await user.click(save);
  expect(state.edit).toHaveBeenCalledWith('e1', 'Dr. Ana Rivera', expect.objectContaining({
    title: 'Engineer', company: 'Acme', expertise: 'Robotics', bio: 'I build robots', phone: '5551234567', photo_url: '',
    linkedin_visible: 'yes', linkedin_url: 'https://www.linkedin.com/in/ana-rivera',
  }));
  expect(state.removeOther).toHaveBeenCalledWith('e1', null);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Dr. Ana Rivera')).toBeInTheDocument();
  expect(screen.getByText('"I build robots"')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'linkedin.com/in/ana-rivera' })).toBeInTheDocument();
  expect(state.review).not.toHaveBeenCalled();
});

test('admins see the tracks an expert picked and move them with Edit tracks', async () => {
  const { MOCK_SESSIONS } = await import('../../models/sessions');
  const saved = MOCK_SESSIONS.splice(0, MOCK_SESSIONS.length);
  const track = (id: string, title: string, start: string, end: string) => ({
    id, title, track: 'techverse', speaker: '', time: start, location: '', duration: '60 min', description: '',
    capacity: 30, enrolled: 1, start, end,
  }) as (typeof MOCK_SESSIONS)[number];
  MOCK_SESSIONS.push(
    track('s1', 'Marketing', '12:45', '14:15'),
    track('s2', 'AI Playground', '12:45', '14:15'),
    track('s3', 'Psychology', '14:15', '15:00'),
  );
  try {
    state.profile = { id: 'admin-1', role: 'admin' };
    state.dashboard.mockResolvedValue([{
      userId: 'e1', fullName: 'Dr. Rivera', email: 'rivera@example.com', expertise: null, bio: null, phone: null,
      title: null, company: null, photoUrl: null, requestedAt: null, stage: 'not_verified',
      beamentorSubmittedAt: '2026-11-21T10:00:00Z', verifiedAt: null, verifiedByName: null,
    }]);
    state.tracks.mockResolvedValue({ e1: [{ id: 's1', title: 'Marketing' }] });
    state.setTracks.mockResolvedValue({ outcome: 'saved', added: 1, removed: 1 });
    const user = userEvent.setup();
    render(<MemoryRouter><ExpertApprovalsPage /></MemoryRouter>);
    expect(await screen.findByText('Serving in 1 track')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Marketing' })).toHaveAttribute('href', '/sessions/s1');

    await user.click(screen.getByRole('button', { name: /Edit tracks/ }));
    const dialog = await screen.findByRole('dialog');
    const save = within(dialog).getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    expect(within(dialog).getByRole('checkbox', { name: 'Marketing' })).toBeChecked();
    // Move: untick Marketing, tick Psychology.
    await user.click(within(dialog).getByRole('checkbox', { name: 'Marketing' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Psychology' }));
    await user.click(save);
    expect(state.setTracks).toHaveBeenCalledWith('e1', ['s3']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Psychology' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Marketing' })).not.toBeInTheDocument();
  } finally {
    MOCK_SESSIONS.splice(0, MOCK_SESSIONS.length, ...saved);
  }
});

test('a refused track save says why and keeps the dialog open', async () => {
  state.profile = { id: 'admin-1', role: 'admin' };
  state.dashboard.mockResolvedValue([{
    userId: 'e1', fullName: 'Dr. Rivera', email: 'rivera@example.com', expertise: null, bio: null, phone: null,
    title: null, company: null, photoUrl: null, requestedAt: null, stage: 'verified',
    beamentorSubmittedAt: '2026-11-21T10:00:00Z', verifiedAt: '2026-11-22T10:00:00Z', verifiedByName: 'Sam',
  }]);
  state.tracks.mockResolvedValue({ e1: [{ id: 'gone', title: 'Old track' }] });
  state.setTracks.mockResolvedValue({ outcome: 'full', title: 'Mock Trial' });
  const user = userEvent.setup();
  render(<MemoryRouter><ExpertApprovalsPage /></MemoryRouter>);
  await user.click(await screen.findByRole('tab', { name: /^Verified/ }));
  // A track missing from the catalog still shows by the name the database gave.
  expect(await screen.findByText('Old track')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Edit tracks/ }));
  const dialog = await screen.findByRole('dialog');
  const open = within(dialog).getAllByRole('checkbox').find((c) => !c.hasAttribute('disabled'))!;
  await user.click(open);
  await user.click(within(dialog).getByRole('button', { name: 'Save' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('"Mock Trial" is full.');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});
