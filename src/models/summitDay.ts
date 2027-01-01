// The Summit day on screen: the shared parts of the day (dayBlocks.ts, from the
// database) as people see them, and the calendar's layout.
import { displayTime, toMinutes } from '../services/summitContent';
import { SUMMIT_DATE } from '../services/summitStatus';
import { SUMMIT_DAY_BLOCKS } from './dayBlocks';

/** A shared part of the day as it reads on a person's own day. */
export interface DayPart {
  id: string;
  title: string;
  /** "9:30 AM". */
  time: string;
  duration: string;
  speaker: string;
  about: string;
}

/**
 * The parts of the day that are required (the keynote), in time order: on
 * everyone's day whatever their role, with no way to take them off. They are
 * not tracks, so they have no seat and don't count toward the most tracks a
 * person can participate in. Empty until the database answers.
 */
export function requiredParts(): DayPart[] {
  return SUMMIT_DAY_BLOCKS
    .filter((b) => b.required)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
    .map((b) => ({
      id: b.id,
      title: b.title,
      time: displayTime(b.start),
      duration: `${toMinutes(b.end) - toMinutes(b.start)} min`,
      speaker: b.speaker,
      about: b.about,
    }));
}

/** The keynote's start, "9:30 AM", or '' until the database answers. */
export function keynoteTime(): string {
  return displayTime(SUMMIT_DAY_BLOCKS.find((b) => b.id === 'keynote')?.start ?? '');
}

export interface SummitHours {
  /** "8:30 AM", when the first part of the day (check-in) starts. */
  start: string;
  /** "4:45 PM", when the last part of the day (closing) ends. */
  end: string;
  /** "8:30 AM to 4:45 PM". */
  label: string;
  /** The same two as moments in Dublin's time, with the offset, wherever the visitor is. */
  startsAt: string;
  endsAt: string;
}

/** The Summit's hours, wherever the site states them. Null until the database answers, so nothing states a wrong one. */
export function summitHours(): SummitHours | null {
  // "HH:mm" sorts as text.
  const from = SUMMIT_DAY_BLOCKS.map((b) => b.start).sort()[0];
  const to = SUMMIT_DAY_BLOCKS.map((b) => b.end).sort().pop();
  if (!from || !to) return null;
  const start = displayTime(from);
  const end = displayTime(to);
  // January, so Pacific Standard Time.
  const moment = (time: string) => `${SUMMIT_DATE}T${time}:00-08:00`;
  return { start, end, label: `${start} to ${end}`, startsAt: moment(from), endsAt: moment(to) };
}

/**
 * Tracks and required parts together, in time order. `tracks` is already in
 * order; a part goes before a track at the same time, and before tracks with
 * no time yet.
 */
export function withRequired<T extends { time: string }, P extends { time: string }>(tracks: T[], parts: P[]): (T | P)[] {
  const out: (T | P)[] = [...tracks];
  for (const part of parts) {
    const at = out.findIndex((x) => !(toMinutes(x.time) < toMinutes(part.time)));
    out.splice(at === -1 ? out.length : at, 0, part);
  }
  return out;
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

/** What the calendar lays out. An `over` block (a fireside chat) lies on top of `under` ones (exhibits). */
export interface Timed<T> {
  item: T;
  start: number;
  end: number;
  over?: boolean;
  under?: boolean;
}

export interface Placed<T> extends Timed<T> {
  /** Side-by-side lane, and how many lanes its overlapping group needs. */
  lane: number;
  lanes: number;
  /** Lanes it covers: its own, and any to its right that are free the whole time. */
  span: number;
  /** It covers an `under` block. */
  onTop?: boolean;
}

/**
 * Lays one column's tracks out like a calendar day: overlapping tracks sit
 * side by side, each group as wide as it needs to be. One with free lanes to
 * its right covers them too, like a fireside chat between presentations, which
 * also lies over an exhibit running the whole time.
 */
export function layoutLanes<T>(items: Timed<T>[]): Placed<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed<T>[] = [];
  let group: Placed<T>[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const flush = () => {
    for (const p of group) {
      p.lanes = laneEnds.length;
      const taken = group.filter((o) => o.lane > p.lane && o.start < p.end && p.start < o.end).map((o) => o.lane);
      p.span = Math.min(p.lanes, ...taken) - p.lane;
    }
    // Only once every span is known, so the exhibit keeps to its own lane.
    for (const p of group.filter((o) => o.over)) {
      const inTheWay = group.filter((o) => o !== p && !o.under && o.start < p.end && p.start < o.end);
      const first = Math.max(0, ...inTheWay.filter((o) => o.lane < p.lane).map((o) => o.lane + o.span));
      const last = Math.min(p.lanes, ...inTheWay.filter((o) => o.lane > p.lane).map((o) => o.lane));
      p.lane = first;
      p.span = last - first;
      p.onTop = group.some((o) => o.under && o.start < p.end && p.start < o.end && o.lane < last && first < o.lane + o.span);
    }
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
    group.push({ ...it, lane, lanes: 1, span: 1 });
  }
  flush();
  return out;
}

/**
 * Lays out a column whose tracks come in groups (TechVerse's computer science
 * and engineering): each group keeps its own lanes, side by side, all day.
 */
export function layoutGroups<T>(groups: Timed<T>[][]): Placed<T>[] {
  const placed = groups.map(layoutLanes);
  const widths = placed.map((g) => Math.max(0, ...g.map((p) => p.lanes)));
  const lanes = widths.reduce((sum, w) => sum + w, 0);
  return placed.flatMap((g, i) => {
    const before = widths.slice(0, i).reduce((sum, w) => sum + w, 0);
    // A part of the day with fewer tracks at once still fills its group's width.
    return g.map((p) => {
      const scale = widths[i] / p.lanes;
      return { ...p, lane: before + p.lane * scale, span: p.span * scale, lanes };
    });
  });
}
