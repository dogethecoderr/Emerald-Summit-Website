import { afterEach, describe, expect, it } from 'vitest';
import { dayBlockFromRow, replaceDayBlocks, SUMMIT_DAY_BLOCKS } from '../dayBlocks';
import { axisLabel, keynoteTime, layoutLanes, requiredParts, summitHours, trackSpan, withRequired } from '../summitDay';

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
