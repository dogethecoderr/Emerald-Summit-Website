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
  review: vi.fn(),
  updateUser: vi.fn(),
  edit: vi.fn(),
  removeOther: vi.fn(),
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
  fetchExpertRequests: async () => [],
  markExpertQueueSeen: async () => {},
  reviewExpert: (id: string, approve: boolean) => state.review(id, approve),
  editExpert: (id: string, name: string, details: unknown) => state.edit(id, name, details),
  ADMIN_EXPERT_KEYS: ['title', 'company', 'expertise', 'bio', 'phone', 'photo_url', 'linkedin_visible', 'linkedin_url'],
}));
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { updateUser: (a: unknown) => state.updateUser(a) } } }));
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
  state.meta = {};
});

test('the BeAMentor step links to BeAMentor and continues only once the box is ticked', async () => {
  // The Guest Expert Policy is already agreed.
  const { GUEST_EXPERT_POLICY } = await import('../../models/codeOfConduct');
  state.profile = { ...expert, code_of_conduct_version: GUEST_EXPERT_POLICY.version };
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/expert/beamentor']}><Routes>
    <Route path="/expert/beamentor" element={<BeAMentorPage />} />
    <Route path="/home" element={<div>Home</div>} />
  </Routes></MemoryRouter>);
  expect(screen.getByRole('link', { name: /Open BeAMentor/ })).toHaveAttribute('href', BEAMENTOR_URL);
  expect(document.body.textContent).not.toMatch(/'2[56]|Summit 2[56]/);
  const go = screen.getByRole('button', { name: 'Continue to the app' });
  expect(go).toBeDisabled();
  expect(screen.getByText('Been a Summit expert before?')).toBeInTheDocument();
  expect(document.body.textContent).toContain('you do not need to apply again');
  await user.click(screen.getByRole('button', { name: 'Skip to the box' }));
  expect(screen.getByRole('checkbox', { name: BEAMENTOR_CHECKBOX })).toHaveFocus();
  await user.click(screen.getByRole('checkbox', { name: BEAMENTOR_CHECKBOX }));
  await user.click(go);
  expect(state.mark).toHaveBeenCalled();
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
  expect(screen.getByRole('status')).toHaveTextContent('waiting to be verified by a Summit organizer');
  expect(screen.getByRole('status')).toHaveTextContent('Until then, you may register for tracks to serve as an expert in.');
  expect(screen.getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/disciplines');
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
  expect(screen.getByText('Every expert is verified.')).toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: /^Verified/ }));
  expect(screen.getByText('Dr. Rivera')).toBeInTheDocument();
  expect(screen.getByText('Pat Lee')).toBeInTheDocument();
});

test('admins edit every field of an expert but their name before verifying', async () => {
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
  // Only the expert changes their name.
  expect(within(dialog).getByLabelText('Full name')).toHaveValue('Dr. Rivera');
  expect(within(dialog).getByLabelText('Full name')).toHaveAttribute('readonly');
  const title = within(dialog).getByLabelText('Job title');
  await user.clear(title);
  await user.type(title, 'Engineer');
  const bio = within(dialog).getByLabelText('Short bio');
  expect(bio).toHaveValue('I build robts');
  await user.clear(bio);
  await user.type(bio, 'I build robots');
  expect(within(dialog).getByLabelText('Mobile number')).toHaveValue('5551234567');
  await user.click(within(dialog).getByRole('button', { name: 'Remove' }));
  await user.click(within(dialog).getByRole('radio', { name: 'Yes, attach their LinkedIn' }));
  await user.type(within(dialog).getByLabelText('Their LinkedIn profile link'), 'linkedin.com/in/ana-rivera');
  expect(within(dialog).getByLabelText('Email')).toHaveAttribute('readonly');
  await user.click(save);
  expect(state.edit).toHaveBeenCalledWith('e1', 'Dr. Rivera', expect.objectContaining({
    title: 'Engineer', company: 'Acme', expertise: 'Robotics', bio: 'I build robots', phone: '5551234567', photo_url: '',
    linkedin_visible: 'yes', linkedin_url: 'https://www.linkedin.com/in/ana-rivera',
  }));
  expect(state.removeOther).toHaveBeenCalledWith('e1', null);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Dr. Rivera')).toBeInTheDocument();
  expect(screen.getByText('"I build robots"')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'linkedin.com/in/ana-rivera' })).toBeInTheDocument();
  expect(state.review).not.toHaveBeenCalled();
});
