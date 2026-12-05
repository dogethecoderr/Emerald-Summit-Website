import { renderHook } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { CODE_OF_CONDUCT, GUEST_EXPERT_POLICY } from '../../models/codeOfConduct';

const state = vi.hoisted(() => ({ auth: {} as Record<string, unknown> }));
vi.mock('../../lib/supabase', () => ({ supabase: null, isSupabaseConfigured: false }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => state.auth }));

const { useRequireProfile, useRequireRole } = await import('../useRequireProfile');

const session = { user: { id: 'u1' } };
// A participant who has finished every gate: sign-up, school, Code of Conduct.
const participant = {
  id: 'u1', role: 'participant', profile_setup_complete: true,
  details: { school: 'Emerald High School' }, code_of_conduct_version: CODE_OF_CONDUCT.version,
};
const expert = {
  id: 'u1', role: 'expert', profile_setup_complete: true, details: { phone: '925-555-0100' },
  code_of_conduct_version: GUEST_EXPERT_POLICY.version, expert_status: 'approved',
  beamentor_submitted_at: '2026-12-01T10:00:00Z', beamentor_verified_at: null,
};
const guard = (opts?: { allowPendingExpert?: boolean }) => renderHook(() => useRequireProfile(opts)).result.current;

beforeEach(() => {
  state.auth = { session, profile: participant, loadingProfile: false };
});

test('a finished participant is let in', () => {
  expect(guard()).toMatchObject({ ready: true, redirect: null, roleName: 'participant' });
});

test('while the account loads it waits, even before the saved session is restored (deep links survive a reload)', () => {
  state.auth = { session: null, profile: null, loadingProfile: true };
  expect(guard()).toMatchObject({ ready: false, redirect: null });
});

test('signed out goes to /home', () => {
  state.auth = { session: null, profile: null, loadingProfile: false };
  expect(guard().redirect).toBe('/home');
});

test.each([
  ['an unfinished sign-up', { ...participant, profile_setup_complete: false }],
  ['a participant with no school', { ...participant, details: {} }],
  ['an account that has not agreed to the current Code of Conduct', { ...participant, code_of_conduct_version: 'old' }],
])('%s goes to /profile', (_name, profile) => {
  state.auth = { session, profile, loadingProfile: false };
  expect(guard().redirect).toBe('/profile');
});

test('an expert who has not ticked BeAMentor goes to the BeAMentor step', () => {
  state.auth = { session, loadingProfile: false, profile: { ...expert, expert_status: 'pending', beamentor_submitted_at: null } };
  expect(guard().redirect).toBe('/expert/beamentor');
});

test('an expert who is not approved is sent home, unless the page allows pending experts', () => {
  state.auth = { session, loadingProfile: false, profile: { ...expert, expert_status: 'pending' } };
  expect(guard().redirect).toBe('/home');
  expect(guard({ allowPendingExpert: true })).toMatchObject({ ready: true, redirect: null });
});

test('a role the page does not allow is bounced home', () => {
  expect(renderHook(() => useRequireRole(['admin'])).result.current).toMatchObject({ ready: false, redirect: '/home' });
  expect(renderHook(() => useRequireRole(['participant'])).result.current).toMatchObject({ ready: true });
});
