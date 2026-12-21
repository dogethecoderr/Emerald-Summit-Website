import { beforeEach, expect, test, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ExpertNoTrackBanner, { NO_TRACK_BANNER_DISMISSED_FLAG, NO_TRACK_BANNER_TEXT } from '../ExpertNoTrackBanner';
import { resetAccountReadForTests } from '../../hooks/useAccountDismissal';

const state = vi.hoisted(() => ({
  profile: {} as Record<string, unknown> | null,
  meta: {} as Record<string, unknown>,
  schedule: { saved: true, loading: false, scheduleError: null as string | null, expertSchedule: [] as string[] },
  updateUser: vi.fn(),
  getUser: vi.fn(),
  serverMeta: {} as Record<string, unknown>,
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({
  session: { user: { id: 'user-1', user_metadata: state.meta } },
  profile: state.profile,
}) }));
vi.mock('../../context/ScheduleContext', () => ({ useSchedule: () => state.schedule }));
vi.mock('../../lib/supabase', () => ({ supabase: { auth: {
  updateUser: (a: unknown) => state.updateUser(a),
  getUser: () => state.getUser(),
} } }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  state.profile = { id: 'user-1', role: 'expert', expert_status: 'approved' };
  state.meta = {};
  state.schedule = { saved: true, loading: false, scheduleError: null, expertSchedule: [] };
  state.updateUser.mockResolvedValue({ data: {}, error: null });
  state.serverMeta = {};
  state.getUser.mockImplementation(async () => ({ data: { user: { id: 'user-1', user_metadata: state.serverMeta } }, error: null }));
  resetAccountReadForTests();
});

const renderBanner = () => render(<MemoryRouter><ExpertNoTrackBanner /></MemoryRouter>);

test('an expert in no track sees the banner, with Explore tracks opening the disciplines page', () => {
  renderBanner();
  expect(screen.getByText(NO_TRACK_BANNER_TEXT)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Explore tracks' })).toHaveAttribute('href', '/disciplines');
});

test('the X hides it for good, on the account too', async () => {
  const user = userEvent.setup();
  const { unmount } = renderBanner();
  await user.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument();
  expect(state.updateUser).toHaveBeenCalledWith({ data: { [NO_TRACK_BANNER_DISMISSED_FLAG]: true } });
  unmount();
  renderBanner();
  expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument();
});

test('closed on another device stays closed here', () => {
  state.meta = { [NO_TRACK_BANNER_DISMISSED_FLAG]: true };
  renderBanner();
  expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument();
});

test('hidden once they serve in a track, while the schedule loads, and for everyone but approved experts', () => {
  state.schedule = { ...state.schedule, expertSchedule: ['s1'] };
  const { rerender } = renderBanner();
  expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument();

  state.schedule = { saved: false, loading: true, scheduleError: null, expertSchedule: [] };
  rerender(<MemoryRouter><ExpertNoTrackBanner /></MemoryRouter>);
  expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument();

  state.schedule = { saved: true, loading: false, scheduleError: null, expertSchedule: [] };
  state.profile = { id: 'user-1', role: 'participant' };
  rerender(<MemoryRouter><ExpertNoTrackBanner /></MemoryRouter>);
  expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument();

  state.profile = { id: 'user-1', role: 'expert', expert_status: 'pending' };
  rerender(<MemoryRouter><ExpertNoTrackBanner /></MemoryRouter>);
  expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument();
});

test('closed in the app: hidden once the page reads the account', async () => {
  // A fresh account: the X test above is remembered in memory for user-1.
  state.profile = { id: 'user-2', role: 'expert', expert_status: 'approved' };
  state.serverMeta = { [NO_TRACK_BANNER_DISMISSED_FLAG]: true };
  renderBanner();
  await waitFor(() => expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument());
  expect(state.getUser).toHaveBeenCalledTimes(1);
});

test('closed in the app while this tab was in the background: hidden when it comes back', async () => {
  // A fresh account: the X test above is remembered in memory for user-1.
  state.profile = { id: 'user-2', role: 'expert', expert_status: 'approved' };
  renderBanner();
  await waitFor(() => expect(state.getUser).toHaveBeenCalledTimes(1));
  expect(screen.getByText(NO_TRACK_BANNER_TEXT)).toBeInTheDocument();

  state.serverMeta = { [NO_TRACK_BANNER_DISMISSED_FLAG]: true };
  resetAccountReadForTests();
  act(() => { window.dispatchEvent(new Event('focus')); });
  await waitFor(() => expect(screen.queryByText(NO_TRACK_BANNER_TEXT)).not.toBeInTheDocument());
});

test('no extra account read when the banner would not show anyway', () => {
  state.schedule = { ...state.schedule, expertSchedule: ['s1'] };
  renderBanner();
  expect(state.getUser).not.toHaveBeenCalled();
});
