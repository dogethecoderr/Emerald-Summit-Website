// Picking the tracks an expert serves in: by the expert on the "Pick your
// tracks" sign-up step (pages/ExpertTracksPage.tsx), and by an admin in
// Expert verification (components/ExpertTracksDialog.tsx, app repo
// expert_tracks_admin.sql). Pure helpers, so the wording and rules are tested.
import { USER_DISCIPLINES, type DisciplineInfo } from './disciplines';
import type { Session } from './sessions';
import { conflictingSession } from './suggested';
import { trackSpan } from './summitDay';
import { orderTracksByTime } from './trackOrder';

export interface TrackGroup {
  discipline: DisciplineInfo;
  tracks: Session[];
}

/**
 * Tracks grouped by discipline, in the disciplines' own order, earliest first
 * within each. `query` keeps tracks whose title or discipline contains it.
 */
export function trackGroups(sessions: Session[], query = ''): TrackGroup[] {
  const q = query.trim().toLowerCase();
  return USER_DISCIPLINES.flatMap((discipline) => {
    const inGroup = sessions.filter((s) => s.track === discipline.name);
    const shown = q && !discipline.label.toLowerCase().includes(q)
      ? inGroup.filter((s) => s.title.toLowerCase().includes(q))
      : inGroup;
    return shown.length ? [{ discipline, tracks: orderTracksByTime(shown) }] : [];
  });
}

/** "9:30 AM – 10:30 AM", or null for a track with no time yet. */
export function trackTimeLabel(s: Pick<Session, 'start' | 'end' | 'time' | 'duration'>): string | null {
  const span = trackSpan(s);
  if (!span) return null;
  const label = (m: number) => {
    const h = Math.floor(m / 60);
    return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  };
  return `${label(span.start)} – ${label(span.end)}`;
}

/**
 * Why a track can't be ticked right now, or null if it can. A ticked track is
 * always allowed (so it can be unticked). `busy` is the rest of the person's
 * day that this list doesn't change (tracks they spectate or manage).
 */
export function trackBlock(
  s: Session,
  opts: { all: Session[]; picked: Set<string>; busy?: Set<string>; conflictsOn: boolean; held?: Set<string> },
): string | null {
  if (opts.picked.has(s.id)) return null;
  // A seat they already hold (spectating) turns into an expert seat, so it is never full for them.
  if (!opts.held?.has(s.id) && s.enrolled >= s.capacity) return 'Full';
  if (!opts.conflictsOn) return null;
  const day = new Set([...opts.picked, ...(opts.busy ?? [])]);
  const clash = conflictingSession(s, opts.all, day);
  return clash ? `Overlaps with ${clash.title}` : null;
}

/** What changed between two lists of track ids. */
export function trackChanges(before: string[], after: string[]): { added: string[]; removed: string[] } {
  const was = new Set(before);
  const now = new Set(after);
  return {
    added: after.filter((id) => !was.has(id)),
    removed: before.filter((id) => !now.has(id)),
  };
}

/** The answer of admin_set_expert_tracks. */
export type ExpertTracksResult =
  | { outcome: 'saved'; added: number; removed: number }
  | { outcome: 'conflict'; title: string; conflictingTitle: string }
  | { outcome: 'full' | 'managing' | 'on_team'; title: string }
  | { outcome: 'not_expert' | 'track_not_found' };

export function expertTracksResultFrom(raw: unknown): ExpertTracksResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const title = typeof r.title === 'string' ? r.title : 'That track';
  switch (r.outcome) {
    case 'saved':
      return { outcome: 'saved', added: Number(r.added) || 0, removed: Number(r.removed) || 0 };
    case 'conflict':
      return {
        outcome: 'conflict', title,
        conflictingTitle: typeof r.conflicting_title === 'string' ? r.conflicting_title : 'another track',
      };
    case 'full':
    case 'managing':
    case 'on_team':
      return { outcome: r.outcome, title };
    case 'not_expert':
      return { outcome: 'not_expert' };
    default:
      return { outcome: 'track_not_found' };
  }
}

/** The admin's message for a save that was refused, or null when it saved. */
export function expertTracksProblem(result: ExpertTracksResult, name: string): string | null {
  switch (result.outcome) {
    case 'saved':
      return null;
    case 'conflict':
      return `"${result.title}" overlaps with "${result.conflictingTitle}", which is also on ${name}'s day. Take one of them off first.`;
    case 'full':
      return `"${result.title}" is full. Raise its capacity in the track editor first, or pick another track.`;
    case 'managing':
      return `${name} manages "${result.title}", so they cannot also serve in it as an expert.`;
    case 'on_team':
      return `${name} is on a team in "${result.title}". They need to leave the team before serving in it as an expert.`;
    case 'not_expert':
      return `${name} is no longer an expert.`;
    case 'track_not_found':
      return 'One of those tracks was deleted. Reload the page and try again.';
  }
}

/** The toast after an admin's save. */
export function expertTracksSavedMessage(added: number, removed: number, name: string): string {
  if (added === 0 && removed === 0) return `No changes to ${name}'s tracks.`;
  return `Saved ${name}'s tracks. They have been notified.`;
}
