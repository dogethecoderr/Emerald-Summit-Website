// Exhibiting as a team in TechVerse (Session.teamExhibit). Someone there with
// a team can add another track at the same time, since a teammate can stay at
// the exhibit. It is the only time conflict a person can override; exhibiting
// solo, the conflict stands. register_for_session enforces it, and the bell
// notes come from the database (app repo, supabase/team_exhibit_overlap.sql).
import type { Session } from './sessions';
import { overlaps } from './suggested';
import { trackSpan } from './summitDay';

/** The rule every exhibit warning states. */
const UNATTENDED = "can't be left completely unattended, or it will be taken down";

/** The Summit Schedule's hover note on an exhibit, and on a fireside chat lying over one. */
export const EXHIBIT_NOTE = `If you're exhibiting with a team, you can step away from your exhibit, but it ${UNATTENDED}.`;

/** A stretch of time in minutes of the day: [570, 630] is 9:30 to 10:30 AM. */
export type Span = [number, number];

export interface ExhibitTeam {
  sessionId: string;
  title: string;
  projectName: string;
  teamCode: string | null;
  /** Everyone on the team, the viewer first, with when another track takes them away. */
  members: { name: string; isMe: boolean; away: Span[] }[];
  /** When nobody on the team is at the exhibit. */
  gaps: Span[];
}

function spansFrom(raw: unknown): Span[] {
  return (Array.isArray(raw) ? raw : []).filter((s): s is Span =>
    Array.isArray(s) && s.length === 2 && s.every((n) => typeof n === 'number') && s[0] < s[1]);
}

/** Parses my_exhibit_teams. */
export function exhibitTeamsFrom(raw: unknown): ExhibitTeam[] {
  return (Array.isArray(raw) ? raw : [])
    .filter((t): t is Record<string, unknown> => t != null && typeof t === 'object')
    .map((t) => ({
      sessionId: String(t.session_id ?? ''),
      title: String(t.title ?? ''),
      projectName: String(t.project_name ?? ''),
      teamCode: typeof t.team_code === 'string' ? t.team_code : null,
      members: (Array.isArray(t.members) ? t.members as Record<string, unknown>[] : []).map((m) => ({
        name: String(m.name ?? 'A teammate'),
        isMe: m.is_me === true,
        away: spansFrom(m.away),
      })),
      gaps: spansFrom(t.gaps),
    }));
}

const clock = (m: number) => {
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

/** "Ana", "Ana and Ben", "Ana, Ben and Cy". */
export function listOf(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "9:30 AM to 10:30 AM and 11:00 AM to 12:00 PM". */
export function spansLabel(spans: Span[]): string {
  return listOf(spans.map(([a, b]) => `${clock(a)} to ${clock(b)}`));
}

function spanOf(s: Session): Span | null {
  const span = trackSpan(s);
  return span && [span.start, span.end];
}

/** When nobody would be at the exhibit if the viewer also went to `adding`. */
export function gapsIfAdded(team: ExhibitTeam, exhibit: Session, adding: Session): Span[] {
  const [e, a] = [spanOf(exhibit), spanOf(adding)];
  if (!e || !a) return team.gaps;
  const mine: Span = [Math.max(e[0], a[0]), Math.min(e[1], a[1])];
  const away = team.members.map((m) => (m.isMe ? [...m.away, mine] : m.away));
  const edges = [...new Set([...e, ...away.flat(2)])].sort((x, y) => x - y);
  const out: Span[] = [];
  for (let i = 0; i + 1 < edges.length; i++) {
    const [from, to] = [edges[i], edges[i + 1]];
    if (!away.every((spans) => spans.some((s) => s[0] <= from && to <= s[1]))) continue;
    const last = out[out.length - 1];
    if (last && last[1] === from) last[1] = to;
    else out.push([from, to]);
  }
  return out;
}

export interface MyDay {
  /** Tracks the viewer participates in. */
  participating: string[];
  /** Tracks they spectate or serve in as an expert. */
  attending: string[];
  /** Tracks they manage. */
  managing: string[];
  exhibitTeams: ExhibitTeam[];
}

/**
 * What a track's time means for the viewer's day.
 *   none     nothing overlaps
 *   blocked  a time conflict
 *   exhibit  it can be added because of a team exhibit: `during` are their
 *            team's exhibits it overlaps, and `alongside` the tracks they
 *            could only keep by joining this one, itself an exhibit, with a team
 */
export type DayOverlap =
  | { kind: 'none' | 'blocked' }
  | { kind: 'exhibit'; during: { team: ExhibitTeam; exhibit: Session }[]; alongside: Session[] };

/** `canTeamUp`: whether the viewer could join `s` with a team at all. */
export function dayOverlap(s: Session, all: Session[], day: MyDay, canTeamUp: boolean): DayOverlap {
  const onDay = new Set([...day.participating, ...day.attending, ...day.managing]);
  const during: { team: ExhibitTeam; exhibit: Session }[] = [];
  const alongside: Session[] = [];
  for (const other of all) {
    if (other.id === s.id || !onDay.has(other.id) || !overlaps(other, s)) continue;
    const exhibiting = other.teamExhibit === true && day.participating.includes(other.id);
    const team = exhibiting ? day.exhibitTeams.find((t) => t.sessionId === other.id) : undefined;
    if (day.managing.includes(other.id) || (exhibiting && !team)) return { kind: 'blocked' };
    if (team) during.push({ team, exhibit: other });
    else if (s.teamExhibit && canTeamUp) alongside.push(other);
    else return { kind: 'blocked' };
  }
  return during.length || alongside.length ? { kind: 'exhibit', during, alongside } : { kind: 'none' };
}

/** The viewer's team exhibits that `s`, a track on their day, takes them away from. */
export function exhibitsMissedFor(s: Session, all: Session[], teams: ExhibitTeam[]): ExhibitTeam[] {
  return teams.filter((t) => {
    const exhibit = all.find((x) => x.id === t.sessionId);
    return exhibit != null && exhibit.id !== s.id && overlaps(exhibit, s);
  });
}

/** What the warning says before an overlapping track is added. */
export interface AwayWarning {
  /** What overlaps with what. */
  overlap: string;
  /** What they have to sort out with their team first. */
  ask: string;
  /** Set when nobody would be at the exhibit, and when. */
  gap: string | null;
  /** What their teammates will hear, or null with no teammates yet. */
  told: string | null;
}

const spanText = (s: Session) => {
  const span = spanOf(s);
  return span ? ` from ${spansLabel([span])}` : '';
};

/** Adding `adding` while on a team at `exhibit`. */
export function awayWarning(adding: Session, team: ExhibitTeam, exhibit: Session): AwayWarning {
  const mates = team.members.filter((m) => !m.isMe).map((m) => m.name);
  const gaps = gapsIfAdded(team, exhibit, adding);
  const when = spansLabel(gaps);
  return {
    overlap: `"${adding.title}" is${spanText(adding)}, during "${exhibit.title}", where your team is exhibiting "${team.projectName}".`,
    ask: mates.length > 0
      ? `Your exhibit ${UNATTENDED}. Before you add this, please make sure you've agreed with ${listOf(mates)} on who will be there while you're away.`
      : `Your exhibit ${UNATTENDED}. A teammate needs to be there while you're away.`,
    gap: gaps.length === 0 ? null
      : mates.length > 0
        ? `As of now, nobody would be at your exhibit from ${when}. The rest of your team has other tracks then too.`
        : `You're the only one on your team so far, so nobody would be at your exhibit from ${when}.${team.teamCode ? ` Share your team code, ${team.teamCode}, so a teammate can join.` : ''}`,
    told: mates.length > 0 ? `If you add this, ${listOf(mates)} will be notified that you'll be away, and when.` : null,
  };
}

/** Joining `exhibit` with a team while `alongside` is already on their day. */
export function joinExhibitWarning(exhibit: Session, alongside: Session[], joining: boolean): AwayWarning {
  return {
    overlap: `${listOf(alongside.map((s) => `"${s.title}"${spanText(s)}`))} ${alongside.length === 1 ? 'is' : 'are'} already on your day, during "${exhibit.title}".`,
    ask: `You can keep both because you're exhibiting as a team, but your exhibit ${UNATTENDED}. Please make sure a teammate will be there while you're away.`,
    gap: null,
    told: joining
      ? "If you add this, your teammates will be notified that you'll be away, and when."
      : "Teammates who join will be notified that you'll be away, and when.",
  };
}

/** Why Solo can't be picked at an exhibit, or null. */
export function soloBlockedReason(alongside: Session[]): string | null {
  if (alongside.length === 0) return null;
  return `You have ${listOf(alongside.map((s) => `"${s.title}"`))} at the same time, so you can only be at this exhibit with a team. To go solo, take ${alongside.length === 1 ? 'it' : 'them'} off your day first.`;
}
