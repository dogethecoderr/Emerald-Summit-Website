import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog } from '@/components/ui/dialog';

// Radix's Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const state = vi.hoisted(() => ({ ready: true, save: vi.fn(), preview: vi.fn(), notify: vi.fn() }));

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ profile: { role: 'admin' } }) }));
vi.mock('../../services/summitContent', () => ({
  deleteSession: vi.fn(),
  hasEighthGradeColumn: () => true,
  hasQuestionSwitchColumns: () => true,
  hasSpectateOnlyColumn: () => state.ready,
  notifyTimeConflicts: state.notify,
  previewTimeConflicts: state.preview,
  saveSessionColumns: state.save,
  toMinutes: (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  },
}));
vi.mock('../../services/organizer', () => ({
  fetchSessionRoster: vi.fn().mockResolvedValue([]),
  fetchRooms: vi.fn().mockResolvedValue([]),
}));
vi.mock('../session/SessionPhotosEditor', () => ({ default: () => null }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import SharedSessionForm from '../verse/SharedSessionForm';
import type { Session } from '../../models/sessions';

const session = {
  id: 's1',
  track: 'techverse',
  title: 'Engineering Panel',
  time: '10:30 AM',
  start: '10:30',
  end: '11:00',
  duration: '30 min',
  capacity: 35,
  enrolled: 0,
  maxTeamSize: 4,
  questions: [],
  customProjectPrompt: null,
  roomId: null,
} as unknown as Session;

const editor = (s: Session = session) => render(
  <Dialog open><SharedSessionForm verse="techverse" session={s} onClose={vi.fn()} /></Dialog>,
);

beforeEach(() => {
  vi.clearAllMocks();
  state.save.mockResolvedValue(undefined);
  state.notify.mockResolvedValue(undefined);
  state.preview.mockResolvedValue(0);
});

describe('time change clash warning', () => {
  test('warns how many people clash, then saves and notifies them', async () => {
    state.preview.mockResolvedValue(2);
    editor();
    fireEvent.change(screen.getByLabelText('Start'), { target: { value: '10:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Schedule clash')).toBeInTheDocument();
    expect(screen.getByText(/^2 people on this track have another track at the new time\./)).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Save anyway' }));
    expect(state.save).toHaveBeenCalled();
    expect(state.notify).toHaveBeenCalledWith('s1');
  });

  test('one person reads "has"', async () => {
    state.preview.mockResolvedValue(1);
    editor();
    fireEvent.change(screen.getByLabelText('Start'), { target: { value: '10:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/^1 person on this track has another track at the new time\./)).toBeInTheDocument();
  });

  test('no clash saves without asking', async () => {
    editor();
    fireEvent.change(screen.getByLabelText('Start'), { target: { value: '10:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByText('Schedule clash')).not.toBeInTheDocument();
    expect(state.save).toHaveBeenCalled();
    expect(state.notify).toHaveBeenCalledWith('s1');
  });
});
