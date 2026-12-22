import { expect, test } from 'vitest';
import { afterSignUpPath, trackJoins } from '../pickTracks';
import type { Session } from '../sessions';

const track = (id: string, more: Partial<Session> = {}): Session => ({ id, title: id, track: 'techverse', ...more } as Session);
const sessions = [track('a'), track('b'), track('chat', { spectateOnly: true }), track('past', { participantDeadline: '2020-01-01T00:00:00Z' }), track('young', { allowEighthGraders: true })];
const base = { role: 'participant', sessions, choices: {}, grade: '11', cap: null, participating: 0 };
const types = (ids: string[], more = {}) => trackJoins(ids, { ...base, ...more }).map((j) => j.type);

test('participants, volunteers and organizers start on participating and can switch', () => {
  for (const role of ['participant', 'volunteer', 'admin']) {
    expect(types(['a', 'b'], { role, choices: { b: 'spectator' } })).toEqual(['participant', 'spectator']);
  }
});

test('spectators only ever spectate', () => {
  expect(trackJoins(['a'], { ...base, role: 'attendee', choices: { a: 'participant' } })).toEqual([{ id: 'a', type: 'spectator', choice: false, block: null }]);
});

test('a track they cannot participate in is spectated, with the reason, whatever they chose', () => {
  const joins = trackJoins(['chat', 'past'], { ...base, choices: { chat: 'participant' } });
  expect(joins.map((j) => j.type)).toEqual(['spectator', 'spectator']);
  expect(joins[0].block).toBe('This track is spectate only.');
  expect(joins[1].block).toMatch(/has closed/);
});

test('an 8th grader participates only where the track allows it', () => {
  expect(types(['a', 'young'], { grade: '8' })).toEqual(['spectator', 'participant']);
  expect(types(['young'], { grade: '7' })).toEqual(['spectator']);
  // Where they can't, there is no switch and no reason.
  const joins = trackJoins(['a', 'chat', 'young'], { ...base, grade: '8' });
  expect(joins.map((j) => j.choice)).toEqual([false, false, true]);
  expect(joins.every((j) => j.block === null)).toBe(true);
});

test('past the participation cap the rest are spectated, and switching one frees a place', () => {
  expect(types(['a', 'b'], { cap: 2, participating: 1 })).toEqual(['participant', 'spectator']);
  expect(types(['a', 'b'], { cap: 2, participating: 1, choices: { a: 'spectator' } })).toEqual(['spectator', 'participant']);
});

test('new accounts go on to Pick your tracks, except experts and people coming back to a track', () => {
  expect(afterSignUpPath('volunteer', false)).toBe('/pick-tracks');
  expect(afterSignUpPath('attendee', false)).toBe('/pick-tracks');
  expect(afterSignUpPath('expert', false)).toBe('/home');
  expect(afterSignUpPath('participant', true)).toBe('/home');
});
