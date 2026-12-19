import { describe, expect, test } from 'vitest';
import type { Session } from '../sessions';
import {
  expertTracksProblem, expertTracksResultFrom, expertTracksSavedMessage, trackBlock, trackChanges, trackGroups,
  trackTimeLabel,
} from '../expertTracks';

const session = (id: string, start: string, end: string, more: Partial<Session> = {}): Session => ({
  id, title: id, track: 'techverse', speaker: '', time: start, location: '', duration: '60 min', description: '',
  capacity: 10, enrolled: 0, start, end, ...more,
} as Session);

describe('trackGroups', () => {
  const all = [
    session('Robotics', '13:00', '14:00'),
    session('Coding', '09:30', '10:30'),
    session('Genetics', '10:00', '11:00', { track: 'biosphere' }),
  ];

  test('groups by discipline in their order, earliest first', () => {
    expect(trackGroups(all).map((g) => [g.discipline.name, g.tracks.map((t) => t.id)])).toEqual([
      ['techverse', ['Coding', 'Robotics']],
      ['biosphere', ['Genetics']],
    ]);
  });

  test('search matches a title, or a whole discipline by its name', () => {
    expect(trackGroups(all, 'robo').map((g) => g.tracks.map((t) => t.id))).toEqual([['Robotics']]);
    expect(trackGroups(all, 'BioSphere').map((g) => g.tracks.map((t) => t.id))).toEqual([['Genetics']]);
    expect(trackGroups(all, 'nothing like this')).toEqual([]);
  });
});

test('trackTimeLabel', () => {
  expect(trackTimeLabel(session('a', '09:30', '10:30'))).toBe('9:30 AM – 10:30 AM');
  expect(trackTimeLabel(session('b', '12:45', '14:15'))).toBe('12:45 PM – 2:15 PM');
  expect(trackTimeLabel({ time: '', duration: '', start: '', end: '' })).toBeNull();
});

describe('trackBlock', () => {
  const marketing = session('Marketing', '12:45', '14:15');
  const ai = session('AI Playground', '12:45', '14:15');
  const genetics = session('Genetics', '14:15', '15:00');
  const full = session('Full', '09:00', '10:00', { enrolled: 10 });
  const all = [marketing, ai, genetics, full];

  test('a track overlapping a ticked one says which, only while conflicts are on', () => {
    const picked = new Set(['Marketing']);
    expect(trackBlock(ai, { all, picked, conflictsOn: true })).toBe('Overlaps with Marketing');
    expect(trackBlock(ai, { all, picked, conflictsOn: false })).toBeNull();
    // Back to back is fine.
    expect(trackBlock(genetics, { all, picked, conflictsOn: true })).toBeNull();
  });

  test('tracks spectated or managed count as busy too', () => {
    expect(trackBlock(ai, { all, picked: new Set(), busy: new Set(['Marketing']), conflictsOn: true }))
      .toBe('Overlaps with Marketing');
  });

  test('a ticked track can always be unticked', () => {
    expect(trackBlock(marketing, { all, picked: new Set(['Marketing', 'AI Playground']), conflictsOn: true })).toBeNull();
  });

  test('a full track is blocked unless they already hold a seat in it', () => {
    expect(trackBlock(full, { all, picked: new Set(), conflictsOn: true })).toBe('Full');
    expect(trackBlock(full, { all, picked: new Set(), held: new Set(['Full']), conflictsOn: true })).toBeNull();
  });
});

test('trackChanges', () => {
  expect(trackChanges(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] });
  expect(trackChanges(['a'], ['a'])).toEqual({ added: [], removed: [] });
});

describe('admin_set_expert_tracks answers', () => {
  test('parsed and worded for the admin', () => {
    expect(expertTracksResultFrom({ outcome: 'saved', added: 1, removed: 2 })).toEqual({ outcome: 'saved', added: 1, removed: 2 });
    const clash = expertTracksResultFrom({ outcome: 'conflict', title: 'AI Playground', conflicting_title: 'Marketing' });
    expect(expertTracksProblem(clash, 'Dr. Rivera')).toBe(
      '"AI Playground" overlaps with "Marketing", which is also on Dr. Rivera\'s day. Take one of them off first.');
    expect(expertTracksProblem(expertTracksResultFrom({ outcome: 'full', title: 'Mock Trial' }), 'Dr. Rivera'))
      .toBe('"Mock Trial" is full. Raise its capacity in the track editor first, or pick another track.');
    expect(expertTracksProblem(expertTracksResultFrom({ outcome: 'managing', title: 'Mock Trial' }), 'Dr. Rivera'))
      .toBe('Dr. Rivera manages "Mock Trial", so they cannot also serve in it as an expert.');
    expect(expertTracksProblem(expertTracksResultFrom({ outcome: 'not_expert' }), 'Dr. Rivera')).toBe('Dr. Rivera is no longer an expert.');
    expect(expertTracksResultFrom({ outcome: 'something new' }).outcome).toBe('track_not_found');
    expect(expertTracksProblem({ outcome: 'saved', added: 0, removed: 0 }, 'x')).toBeNull();
  });

  test('the saved message', () => {
    expect(expertTracksSavedMessage(1, 0, 'Dr. Rivera')).toBe("Saved Dr. Rivera's tracks. They have been notified.");
    expect(expertTracksSavedMessage(0, 0, 'Dr. Rivera')).toBe("No changes to Dr. Rivera's tracks.");
  });

  test('no wording breaks the house rules', () => {
    const all = [
      expertTracksProblem(expertTracksResultFrom({ outcome: 'on_team', title: 'T' }), 'N'),
      expertTracksProblem(expertTracksResultFrom({ outcome: 'track_not_found' }), 'N'),
      expertTracksSavedMessage(1, 1, 'N'),
    ].join(' ');
    expect(all).not.toMatch(/aren't|session/i);
  });
});
