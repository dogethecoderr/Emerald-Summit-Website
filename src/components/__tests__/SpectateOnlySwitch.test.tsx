import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog } from '@/components/ui/dialog';

// Radix's Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const state = vi.hoisted(() => ({ ready: true, save: vi.fn() }));

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ profile: { role: 'admin' } }) }));
vi.mock('../../services/summitContent', () => ({
  deleteSession: vi.fn(),
  hasEighthGradeColumn: () => true,
  hasQuestionSwitchColumns: () => true,
  hasSpectateOnlyColumn: () => state.ready,
  notifyTimeConflicts: vi.fn(),
  previewTimeConflicts: vi.fn().mockResolvedValue(0),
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
  state.ready = true;
  state.save.mockResolvedValue(undefined);
});

describe('Spectate only switch', () => {
  test('turning it on hides the participant settings and saves spectate_only', async () => {
    editor();
    expect(screen.getByLabelText('Participant deadline (optional)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('switch', { name: 'Spectate only' }));
    expect(screen.queryByLabelText('Participant deadline (optional)')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Let 8th graders participate')).not.toBeInTheDocument();
    expect(screen.queryByText('Participant questions')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith(expect.objectContaining({ spectate_only: true, participant_deadline: null }), 's1');
  });

  test('a spectate-only track opens with it on, and turning it off saves false', async () => {
    editor({ ...session, spectateOnly: true } as Session);
    const toggle = screen.getByRole('switch', { name: 'Spectate only' });
    expect(toggle).toBeChecked();
    await userEvent.click(toggle);
    expect(screen.getByLabelText('Participant deadline (optional)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith(expect.objectContaining({ spectate_only: false }), 's1');
  });

  test('before the database has the column, the switch is off and never saved', async () => {
    state.ready = false;
    editor();
    expect(screen.getByRole('switch', { name: 'Spectate only' })).toBeDisabled();
    expect(screen.getByText('Available once the Summit database is updated.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save.mock.calls[0][0]).not.toHaveProperty('spectate_only');
  });
});
