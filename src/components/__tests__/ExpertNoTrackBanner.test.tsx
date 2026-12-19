import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ExpertNoTrackBanner, { NO_TRACK_BANNER_DISMISSED_FLAG, NO_TRACK_BANNER_TEXT } from '../ExpertNoTrackBanner';

const state = vi.hoisted(() => ({
  profile: {} as Record<string, unknown> | null,
  meta: {} as Record<string, unknown>,
  schedule: { saved: true, loading: false, scheduleError: null as string | null, expertSchedule: [] as string[] },
  updateUser: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({
  session: { user: { id: 'user-1', user_metadata: state.meta } },
  profile: state.profile,
}) }));
vi.mock('../../context/ScheduleContext', () => ({ useSchedule: () => state.schedule }));
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { updateUser: (a: unknown) => state.updateUser(a) } } }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  state.profile = { id: 'user-1', role: 'expert', expert_status: 'approved' };
  state.meta = {};
  state.schedule = { saved: true, loading: false, scheduleError: null, expertSchedule: [] };
  state.updateUser.mockResolvedValue({ data: {}, error: null });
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
