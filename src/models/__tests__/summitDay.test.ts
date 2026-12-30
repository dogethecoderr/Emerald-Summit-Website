import { afterEach, describe, expect, it } from 'vitest';
import { dayBlockFromRow, replaceDayBlocks, SUMMIT_DAY_BLOCKS } from '../dayBlocks';
import { scheduleGroups } from '../trackOrder';
import { axisLabel, keynoteTime, layoutGroups, layoutLanes, requiredParts, summitHours, trackSpan, withRequired } from '../summitDay';

describe('trackSpan', () => {
  it('reads the database start and end', () => {
    expect(trackSpan({ start: '09:30', end: '10:30', time: '9:30 AM', duration: '60 min' })).toEqual({ start: 570, end: 630 });
  });
  it('falls back to time plus duration', () => {
    expect(trackSpan({ time: '1:30 PM', duration: '45 min' })).toEqual({ start: 810, end: 855 });
  });
  it('is null without a time', () => {
    expect(trackSpan({ time: '', duration: '60 min' })).toBeNull();
  });
});

describe('layoutLanes', () => {
  it('puts overlapping tracks side by side and the rest full width', () => {
    const out = layoutLanes([
      { item: 'a', start: 570, end: 630 },
      { item: 'b', start: 570, end: 630 },
      { item: 'c', start: 630, end: 660 },
    ]);
    const by = Object.fromEntries(out.map((p) => [p.item, p]));
    expect([by.a.lane, by.b.lane].sort()).toEqual([0, 1]);
    expect(by.a.lanes).toBe(2);
    expect(by.c).toMatchObject({ lane: 0, lanes: 1 });
  });
  it('reuses a lane once it frees up inside a group', () => {
    const out = layoutLanes([
      { item: 'long', start: 0, end: 120 },
      { item: 'first', start: 0, end: 60 },
      { item: 'second', start: 60, end: 120 },
    ]);
    expect(out.every((p) => p.lanes === 2)).toBe(true);
    expect(out.find((p) => p.item === 'second')?.lane).toBe(out.find((p) => p.item === 'first')?.lane);
  });
});

describe('layoutGroups', () => {
  // TechVerse's real day, sorted by start then title as the calendar gets it.
  const tracks = ([
    ['Computer Science Exhibits', 630, 780],
    ['Computer Science Presentations (Part 1)', 630, 690],
    ['Engineering Exhibits', 630, 780],
    ['Engineering Presentations (Part 1)', 630, 690],
    ['Product Design (Part 1)', 630, 690],
    ['Computer Science Fireside Chat', 690, 720],
    ['Engineering Fireside Chat', 690, 720],
    ['Computer Science Presentations (Part 2)', 720, 780],
    ['Engineering Presentations (Part 2)', 720, 780],
    ['Product Design (Part 2)', 720, 780],
    ['AI Playground', 825, 915],
    ['CADathon Workshop', 825, 915],
  ] as const).map(([title, start, end]) => ({ title, start, end }));
  const out = layoutGroups(scheduleGroups('techverse', tracks).map((g) => g.map((t) => ({
    item: t.title, start: t.start, end: t.end, over: t.title.includes('Fireside'), under: t.title.includes('Exhibits'),
  }))));
  const at = (title: string) => {
    const p = out.find((x) => x.item === title);
    return p && [p.lane, p.span, p.lanes];
  };

  it('keeps computer science together, then engineering with product design', () => {
    expect(at('Computer Science Exhibits')).toEqual([0, 1, 5]);
    expect(at('Engineering Exhibits')).toEqual([2, 1, 5]);
    for (const part of ['(Part 1)', '(Part 2)']) {
      expect(at(`Computer Science Presentations ${part}`)).toEqual([1, 1, 5]);
      expect(at(`Engineering Presentations ${part}`)).toEqual([3, 1, 5]);
      expect(at(`Product Design ${part}`)).toEqual([4, 1, 5]);
    }
  });
  it('lays a fireside chat across its whole group, over the exhibit', () => {
    expect(at('Computer Science Fireside Chat')).toEqual([0, 2, 5]);
    expect(at('Engineering Fireside Chat')).toEqual([2, 3, 5]);
    expect(out.filter((p) => p.onTop).map((p) => p.item)).toEqual(['Computer Science Fireside Chat', 'Engineering Fireside Chat']);
  });
  it('never lays a fireside chat over a track that is not an exhibit', () => {
    const [talk, chat] = layoutLanes([
      { item: 'talk', start: 0, end: 60 },
      { item: 'chat', start: 30, end: 60, over: true },
    ]);
    expect(talk).toMatchObject({ lane: 0, span: 1 });
    expect(chat).toMatchObject({ lane: 1, span: 1, onTop: false });
  });
  it('fills the group when only one track is on', () => {
    expect(at('AI Playground')).toEqual([0, 2, 5]);
    expect(at('CADathon Workshop')).toEqual([2, 3, 5]);
  });
  it('drops nothing: an unknown title joins the last group', () => {
    expect(scheduleGroups('techverse', [{ title: 'Something new' }])).toEqual([[], [{ title: 'Something new' }]]);
    expect(scheduleGroups('biosphere', [{ title: 'Genetics' }])).toEqual([[{ title: 'Genetics' }]]);
  });
});

describe('axisLabel', () => {
  it('names hours with AM/PM and halves by the clock', () => {
    expect(axisLabel(540)).toBe('9 AM');
    expect(axisLabel(750)).toBe('12:30');
    expect(axisLabel(780)).toBe('1 PM');
  });
});

describe('the shared parts of the day', () => {
  const sample = [...SUMMIT_DAY_BLOCKS];
  afterEach(() => replaceDayBlocks(sample));

  it('follow the database rows, not the code', () => {
    replaceDayBlocks([
      { id: 'lunch', title: 'Lunch', start_time: '12:15', end_time: '13:00', is_break: true, required: false },
      { id: 'keynote', title: 'Opening', start_time: '11:00', end_time: '11:30', required: true, speaker: ' Someone ', about: null },
    ].map(dayBlockFromRow));
    expect(keynoteTime()).toBe('11:00 AM');
    expect(requiredParts()).toEqual([
      { id: 'keynote', title: 'Opening', time: '11:00 AM', duration: '30 min', speaker: 'Someone', about: '' },
    ]);
  });
  it('are empty until the database answers', () => {
    replaceDayBlocks([]);
    expect(keynoteTime()).toBe('');
    expect(requiredParts()).toEqual([]);
    expect(summitHours()).toBeNull();
  });
  it('set the hours: the start of check-in to the end of the last part', () => {
    expect(summitHours()).toEqual({
      start: '8:30 AM', end: '4:30 PM', label: '8:30 AM to 4:30 PM',
      startsAt: '2027-01-23T08:30:00-08:00', endsAt: '2027-01-23T16:30:00-08:00',
    });
    replaceDayBlocks(sample.map((b) => (b.id === 'closing' ? { ...b, end: '17:00' } : b)));
    expect(summitHours()?.label).toBe('8:30 AM to 5:00 PM');
  });
  it('sit in time order among the tracks, before ones with no time', () => {
    const at = (...times: string[]) => withRequired(times.map((time) => ({ time })), [{ time: '9:30 AM' }]).map((x) => x.time);
    expect(at()).toEqual(['9:30 AM']);
    expect(at('10:30 AM', '1:45 PM')).toEqual(['9:30 AM', '10:30 AM', '1:45 PM']);
    expect(at('8:30 AM', '10:30 AM')).toEqual(['8:30 AM', '9:30 AM', '10:30 AM']);
    expect(at('8:30 AM')).toEqual(['8:30 AM', '9:30 AM']);
    expect(at('')).toEqual(['9:30 AM', '']);
  });
});
