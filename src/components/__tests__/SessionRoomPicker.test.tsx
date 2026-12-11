import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog } from '@/components/ui/dialog';

// Radix's Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const state = vi.hoisted(() => ({ role: 'admin', save: vi.fn(), fetchRooms: vi.fn() }));

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ profile: { role: state.role } }) }));
vi.mock('../../services/summitContent', () => ({
  deleteSession: vi.fn(),
  hasEighthGradeColumn: () => true,
  hasQuestionSwitchColumns: () => true,
  hasSpectateOnlyColumn: () => true,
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
  fetchRooms: state.fetchRooms,
}));
vi.mock('../session/SessionPhotosEditor', () => ({ default: () => null }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import SharedSessionForm from '../verse/SharedSessionForm';
import type { Session } from '../../models/sessions';

const ROOMS = [
  { id: 'r1', name: 'F-130', sortOrder: 0 },
  { id: 'r2', name: 'Lecture Hall', sortOrder: 0 },
];

const session = {
  id: 's1',
  track: 'techverse',
  title: 'Product Design (Part 2)',
  time: '11:00 AM',
  start: '11:00',
  end: '12:00',
  duration: '60 min',
  capacity: 50,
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
  state.role = 'admin';
  state.save.mockResolvedValue(undefined);
  state.fetchRooms.mockResolvedValue(ROOMS);
});

describe('track editor room picker', () => {
  test('an organizer picks a room and it saves with its name', async () => {
    editor();
    const picker = screen.getByLabelText('Room');
    await waitFor(() => expect(picker).toBeEnabled());
    await userEvent.selectOptions(picker, 'r2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith(expect.objectContaining({ room_id: 'r2', room: 'Lecture Hall' }), 's1');
  });

  test('the track opens on its current room and can be cleared', async () => {
    editor({ ...session, roomId: 'r1' } as Session);
    const picker = screen.getByLabelText('Room');
    await waitFor(() => expect(picker).toHaveValue('r1'));
    await userEvent.selectOptions(picker, '');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith(expect.objectContaining({ room_id: null, room: '' }), 's1');
  });

  test('if the rooms fail to load, the save leaves the room alone', async () => {
    state.fetchRooms.mockRejectedValue(new Error('offline'));
    editor({ ...session, roomId: 'r1' } as Session);
    await waitFor(() => expect(state.fetchRooms).toHaveBeenCalled());
    expect(screen.getByLabelText('Room')).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const saved = state.save.mock.calls[0][0];
    expect(saved).not.toHaveProperty('room_id');
    expect(saved).not.toHaveProperty('room');
  });

  test('other editors see no picker and never save a room', async () => {
    state.role = 'volunteer';
    editor({ ...session, roomId: 'r1' } as Session);
    expect(screen.queryByLabelText('Room')).not.toBeInTheDocument();
    expect(screen.getByText(/Only organizers can change the room/)).toBeInTheDocument();
    expect(state.fetchRooms).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const saved = state.save.mock.calls[0][0];
    expect(saved).not.toHaveProperty('room_id');
    expect(saved).not.toHaveProperty('room');
  });
});
