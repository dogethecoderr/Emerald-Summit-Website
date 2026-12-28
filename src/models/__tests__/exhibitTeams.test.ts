import { describe, expect, test } from 'vitest';
import type { Session } from '../sessions';
import {
  awayWarning, dayOverlap, exhibitTeamsFrom, gapsIfAdded, joinExhibitWarning, soloBlockedReason, spansLabel,
  type ExhibitTeam, type MyDay,
} from '../exhibitTeams';

const track = (id: string, start: string, end: string, more: Partial<Session> = {}) =>
  ({ id, title: id, track: 'techverse', time: start, duration: '', start, end, ...more }) as Session;

const exhibit = track('Engineering Exhibits', '09:30', '12:00', { teamExhibit: true });
const csExhibit = track('CS Exhibits', '09:30', '12:00', { teamExhibit: true });
const part1 = track('Part 1', '09:30', '10:30');
const seminar = track('Seminar', '10:00', '11:00');
const afternoon = track('Afternoon', '13:00', '14:00');
const all = [exhibit, csExhibit, part1, seminar, afternoon];

const team = (away: Record<string, [number, number][]> = {}): ExhibitTeam => ({
  sessionId: exhibit.id, title: exhibit.title, projectName: 'Solar Car', teamCode: 'TV4821', gaps: [],
  members: ['Me', 'Ben', 'Cy'].map((name) => ({ name, isMe: name === 'Me', away: away[name] ?? [] })),
});
const day = (over: Partial<MyDay>): MyDay => ({ participating: [], attending: [], managing: [], exhibitTeams: [], ...over });

describe('dayOverlap', () => {
  const onTeam = day({ participating: [exhibit.id], exhibitTeams: [team()] });

  test('with a team at the exhibit, an overlapping track can be added', () => {
    expect(dayOverlap(part1, all, onTeam, true)).toMatchObject({ kind: 'exhibit', during: [{ exhibit }], alongside: [] });
    expect(dayOverlap(afternoon, all, onTeam, true)).toEqual({ kind: 'none' });
  });

  test('solo at the exhibit, it is a conflict', () => {
    expect(dayOverlap(part1, all, day({ participating: [exhibit.id] }), true)).toEqual({ kind: 'blocked' });
  });

  test('spectating the exhibit is an ordinary conflict', () => {
    expect(dayOverlap(part1, all, day({ attending: [exhibit.id] }), true)).toEqual({ kind: 'blocked' });
  });

  test('two other tracks at the same time still conflict, team or not', () => {
    expect(dayOverlap(seminar, all, { ...onTeam, attending: [part1.id] }, true)).toEqual({ kind: 'blocked' });
  });

  test('something they manage always conflicts', () => {
    expect(dayOverlap(seminar, all, { ...onTeam, managing: [part1.id] }, true)).toEqual({ kind: 'blocked' });
  });

  test('an exhibit over a track they have is open only if they can team up', () => {
    const busy = day({ attending: [part1.id] });
    expect(dayOverlap(exhibit, all, busy, true)).toEqual({ kind: 'exhibit', during: [], alongside: [part1] });
    expect(dayOverlap(exhibit, all, busy, false)).toEqual({ kind: 'blocked' });
  });
});

describe('who is there', () => {
  test('no gap while a teammate stays', () => {
    expect(gapsIfAdded(team({ Ben: [[570, 630]] }), exhibit, part1)).toEqual([]);
  });

  test('a gap only where everyone is away', () => {
    expect(gapsIfAdded(team({ Ben: [[600, 660]], Cy: [[570, 615], [615, 720]] }), exhibit, part1)).toEqual([[600, 630]]);
  });

  test("counts the viewer's other tracks too, and stays inside the exhibit", () => {
    const long = track('Long', '08:00', '10:00');
    expect(gapsIfAdded(team({ Me: [[600, 630]], Ben: [[570, 720]], Cy: [[570, 720]] }), exhibit, long)).toEqual([[570, 630]]);
  });
});

describe('the warning', () => {
  test('names the teammates and the time nobody is there', () => {
    const w = awayWarning(part1, team({ Ben: [[570, 600]], Cy: [[570, 600]] }), exhibit);
    expect(w.overlap).toBe('"Part 1" is from 9:30 AM to 10:30 AM, during "Engineering Exhibits", where your team is exhibiting "Solar Car".');
    expect(w.ask).toContain('agreed with Ben and Cy on who will be there');
    expect(w.gap).toContain('nobody would be at your exhibit from 9:30 AM to 10:00 AM');
    expect(w.told).toBe("If you add this, Ben and Cy will be notified that you'll be away, and when.");
  });

  test('alone on the team, it says so and gives the code to share', () => {
    const alone = { ...team(), members: [{ name: 'Me', isMe: true, away: [] }] };
    const w = awayWarning(part1, alone, exhibit);
    expect(w.gap).toContain("You're the only one on your team so far");
    expect(w.gap).toContain('TV4821');
    expect(w.told).toBeNull();
  });

  test('joining the exhibit second', () => {
    expect(joinExhibitWarning(exhibit, [part1], true).overlap)
      .toBe('"Part 1" from 9:30 AM to 10:30 AM is already on your day, during "Engineering Exhibits".');
    expect(soloBlockedReason([])).toBeNull();
    expect(soloBlockedReason([part1])).toContain('take it off your day first');
  });
});

test('reads my_exhibit_teams, dropping times that make no sense', () => {
  const [t] = exhibitTeamsFrom([{
    session_id: 's', title: 'Exhibits', project_name: 'P', team_code: 'TV1', gaps: [[630, 660], [700, 700], 'x'],
    members: [{ name: 'Ana', is_me: true, away: [[570, 630]] }, { name: 'Ben', is_me: false, away: null }],
  }]);
  expect(t.gaps).toEqual([[630, 660]]);
  expect(t.members).toEqual([{ name: 'Ana', isMe: true, away: [[570, 630]] }, { name: 'Ben', isMe: false, away: [] }]);
  expect(exhibitTeamsFrom(null)).toEqual([]);
  expect(spansLabel([[570, 630], [660, 720]])).toBe('9:30 AM to 10:30 AM and 11:00 AM to 12:00 PM');
});
