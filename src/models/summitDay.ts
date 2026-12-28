// The parts of the Summit day every student shares (check-in, the keynote,
// lunch, closing), shown as bands across the Disciplines calendar view.
// From the draft schedule of Dec 6, 2026 (based on '25 and '26 data): keynote
// 8:30, sessions from 9:30, lunch at 12:00, closing at 3:00; all moved one hour
// later on Dec 28, 2026 (scripts/shift_schedule_one_hour.sql). Change them here
// when the day is final.
import { displayTime, toMinutes } from '../services/summitContent';

export interface DayBlock {
  title: string;
  /** 24-hour "HH:mm". */
  start: string;
  end: string;
  /** Not an event (check-in, lunch): a neutral band, so it doesn't read as one. */
  isBreak?: boolean;
}

const KEYNOTE_BLOCK: DayBlock = { title: 'Welcome and keynote', start: '09:30', end: '10:15' };

export const SUMMIT_DAY_BLOCKS: DayBlock[] = [
  { title: 'Check-in and Setup', start: '08:30', end: '09:30', isBreak: true },
  KEYNOTE_BLOCK,
  { title: 'Lunch', start: '13:00', end: '13:45', isBreak: true },
  { title: 'Closing', start: '16:00', end: '16:30' },
];

/**
 * The keynote as it reads on a person's own day (My Schedule and Home). It is
 * required: on everyone's day whatever their role, with no way to take it off.
 * It is not a track, so it has no seat and doesn't count toward the most tracks
 * a person can participate in.
 */
export function keynoteOnMyDay(): { title: string; time: string; duration: string; about: string; speaker: string } {
  return {
    title: KEYNOTE_BLOCK.title,
    time: displayTime(KEYNOTE_BLOCK.start),
    duration: `${toMinutes(KEYNOTE_BLOCK.end) - toMinutes(KEYNOTE_BLOCK.start)} min`,
    about: 'The whole Summit together before the tracks begin. Everyone attends.',
    speaker: 'Speaker to be announced',
  };
}

/** Where the keynote goes in a day's track times, already in order: before the first one that isn't earlier. */
export function keynoteIndex(times: string[]): number {
  const start = toMinutes(KEYNOTE_BLOCK.start);
  const at = times.findIndex((t) => !(toMinutes(t) < start));
  return at === -1 ? times.length : at;
}

/** A track's start and end in minutes after midnight, or null without a time. */
export function trackSpan(s: { start?: string; end?: string; time: string; duration: string }): { start: number; end: number } | null {
  const start = toMinutes(s.start ?? s.time);
  if (!Number.isFinite(start)) return null;
  let end = s.end ? toMinutes(s.end) : NaN;
  if (!Number.isFinite(end) || end <= start) {
    const mins = Number(/^(\d+)/.exec(s.duration?.trim() ?? '')?.[1]);
    end = start + (mins > 0 ? mins : 30);
  }
  return { start, end };
}

/** "9:30", or "12:00" (no AM/PM: the axis says which). */
export function clockLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, '0')}`;
}

/** "9 AM" on the hour, "9:30" on the half. */
export function axisLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}` : clockLabel(minutes);
}

export interface Placed<T> {
  item: T;
  start: number;
  end: number;
  /** Side-by-side lane, and how many lanes its overlapping group needs. */
  lane: number;
  lanes: number;
}

/**
 * Lays one column's tracks out like a calendar day: overlapping tracks sit
 * side by side, each group as wide as it needs to be.
 */
export function layoutLanes<T>(items: { item: T; start: number; end: number }[]): Placed<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed<T>[] = [];
  let group: Placed<T>[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const flush = () => {
    for (const p of group) p.lanes = laneEnds.length;
    out.push(...group);
    group = [];
    laneEnds = [];
  };
  for (const it of sorted) {
    if (it.start >= groupEnd) {
      flush();
      groupEnd = it.end;
    } else groupEnd = Math.max(groupEnd, it.end);
    let lane = laneEnds.findIndex((e) => e <= it.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(it.end);
    } else laneEnds[lane] = it.end;
    group.push({ ...it, lane, lanes: 1 });
  }
  flush();
  return out;
}
