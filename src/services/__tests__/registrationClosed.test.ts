import { beforeEach, describe, expect, test, vi } from 'vitest';

const backend = vi.hoisted(() => ({ error: null as { message: string } | null, data: null as unknown }));

vi.mock('../../lib/supabase', () => ({
  supabase: { rpc: async () => ({ data: backend.data, error: backend.error }) },
  isSupabaseConfigured: true,
}));

import { toggleRegistration, updateMyRegistration } from '../sessionRegistration';
import { projectProblemMessage } from '../../models/registration';
import { REGISTRATION_CLOSED_MESSAGE } from '../siteSwitches';
import { REMOVED_FROM_SESSION_MESSAGE } from '../sessionRemovals';

beforeEach(() => {
  backend.error = null;
  backend.data = null;
});

describe('register_for_session while registration is closed', () => {
  test("the server's registration_closed refusal reads as the closed message", async () => {
    backend.error = { message: 'registration_closed' };
    await expect(toggleRegistration('s1', { add: true, type: 'spectator' }))
      .resolves.toEqual({ outcome: 'invalid_project', message: `${REGISTRATION_CLOSED_MESSAGE}.` });
  });

  test('other errors still throw', async () => {
    backend.error = { message: 'Session not found' };
    await expect(toggleRegistration('s1', { add: true })).rejects.toThrow('Session not found');
  });
});

describe('register_for_session after an organizer removed you', () => {
  test("the server's removed_from_session refusal reads as a plain message", async () => {
    backend.error = { message: 'removed_from_session' };
    await expect(toggleRegistration('s1', { add: true }))
      .resolves.toEqual({ outcome: 'invalid_project', message: REMOVED_FROM_SESSION_MESSAGE });
  });
});

describe('joining with a team code after ten wrong ones', () => {
  const join = { action: 'joinTeam', teamCode: 'TVABC234' } as const;
  const wait = projectProblemMessage('too_many_tries')!;

  test('signing up says to wait', async () => {
    backend.error = { message: 'too_many_tries' };
    expect(wait).toContain('Wait 15 minutes');
    await expect(toggleRegistration('s1', { add: true, project: join }))
      .resolves.toEqual({ outcome: 'invalid_project', message: wait });
  });

  test('editing a sign-up says to wait', async () => {
    backend.error = { message: 'too_many_tries' };
    await expect(updateMyRegistration('s1', {}, join)).rejects.toThrow(wait);
  });
});
