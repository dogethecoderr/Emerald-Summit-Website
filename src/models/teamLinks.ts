import { MOCK_SESSIONS, type Session } from './sessions';
import { TEAM_SECTIONS, type TeamAffiliation, type TeamLinkKey, type TeamMember, type TeamMention } from './team';
import { orderTracksByTime } from './trackOrder';
import { VERSE_VIBES } from './verseVibes';

type TrackTarget = {
  kind: 'track';
  label: string;
  discipline: string;
  topic: RegExp;
  format?: RegExp;
  aliases: readonly string[];
};
type DisciplineTarget = { kind: 'discipline'; label: string; discipline: string };
type TeamTarget = TrackTarget | DisciplineTarget;

export const TEAM_TARGETS: Record<TeamLinkKey, TeamTarget> = {
  'engineering-exhibits': {
    kind: 'track', label: 'Engineering Exhibits', discipline: 'techverse',
    topic: /\b(?:engineering|engg)\b/, format: /\bexhibits?\b/,
    aliases: ['Engineering Exhibits', 'Engineering Exhibit'],
  },
  'computer-science-presentations': {
    kind: 'track', label: 'Computer Science Presentations', discipline: 'techverse',
    topic: /\b(?:computer\s*science|comp\s*sci(?:ence)?|computing|cs)\b/, format: /\bpresentations?\b/,
    aliases: ['Computer Science Presentations', 'Comp Sci Presentations', 'CS Presentations'],
  },
  cadathon: {
    kind: 'track', label: 'CADathon', discipline: 'techverse',
    topic: /\b(?:cadathon|cad a thon|cad|computer aided design)\b/,
    aliases: ['CADathon'],
  },
  'ai-playground': {
    kind: 'track', label: 'AI Playground', discipline: 'techverse',
    topic: /\b(?:ai|artificial intelligence) playground\b/,
    aliases: ['AI Playground'],
  },
  'product-design': {
    kind: 'track', label: 'Product Design', discipline: 'techverse',
    topic: /\bproduct design\b/, aliases: ['Product Design'],
  },
  'health-sciences': {
    kind: 'track', label: 'Health Sciences', discipline: 'biosphere',
    topic: /\bhealth sciences?\b/, aliases: ['Health Sciences', 'Health Sciences Track'],
  },
  genetics: {
    kind: 'track', label: 'Genetics', discipline: 'biosphere',
    topic: /\bgenetics?\b/, aliases: ['Genetics', 'Genetics Track'],
  },
  psychology: {
    kind: 'track', label: 'Psychology', discipline: 'biosphere',
    topic: /\b(?:psychology|pyschology)\b/, aliases: ['Psychology', 'Psychology Track'],
  },
  'art-literature': {
    kind: 'track', label: 'Art and Literature', discipline: 'imaginex',
    topic: /\b(?:art|literature|lit)\b/,
    aliases: ['Art/Lit', 'Art and Literature', 'Art & Literature', 'Art/Literature'],
  },
  drama: {
    kind: 'track', label: 'Drama', discipline: 'imaginex',
    topic: /\b(?:drama|improv|theatre|theater)\b/, aliases: ['Drama', 'Drama and Improv'],
  },
  marketing: {
    kind: 'track', label: 'Marketing', discipline: 'ventureverse',
    topic: /\bmarketing\b/,
    aliases: ['Marketing', 'Marketing Track'],
  },
  biosphere: { kind: 'discipline', label: 'BioSphere', discipline: 'biosphere' },
  imaginex: { kind: 'discipline', label: 'ImagineX', discipline: 'imaginex' },
  'techverse-engineering': { kind: 'discipline', label: 'TechVerse Engineering', discipline: 'techverse' },
};

export function teamTarget(key: string): TeamTarget | undefined {
  return Object.prototype.hasOwnProperty.call(TEAM_TARGETS, key) ? TEAM_TARGETS[key as TeamLinkKey] : undefined;
}

// ---------------------------------------------------------------------------
// Exact tracks (Dec 19, 2026): `session:<id>`, one per Part
// ---------------------------------------------------------------------------

const SESSION_PREFIX = 'session:';

/** The affiliation for one exact track from the catalog. */
export const sessionAffiliation = (id: string): TeamAffiliation => `session:${id}`;

/** The track ids an affiliation names: [] for a curated key, several for a joined bio link. */
export function sessionIdsOf(key: string): string[] {
  return key.startsWith(SESSION_PREFIX) ? key.slice(SESSION_PREFIX.length).split('+').filter(Boolean) : [];
}

/** A curated key or an exact-track one; anything else is a key this website does not know. */
export function isTeamAffiliation(key: unknown): key is TeamAffiliation {
  return typeof key === 'string' && (teamTarget(key) != null || /^session:[\w-]+(?:\+[\w-]+)*$/.test(key));
}

/** "Product Design (Part 1)" -> "Product Design": the name a track's Parts share. */
export function trackBaseTitle(title: string): string {
  return title.replace(/\s*\((?:part|pt\.?)\s*\d+\)\s*$/i, '').trim();
}

function sessionsOf<T extends Pick<Session, 'id'>>(key: string, sessions: readonly T[]): T[] {
  return sessionIdsOf(key).map((id) => sessions.find((s) => s.id === id)).filter((s): s is T => s != null);
}

/** A discipline lead, or a track (curated or exact). */
export function affiliationKind(key: TeamAffiliation): 'discipline' | 'track' {
  return teamTarget(key)?.kind ?? 'track';
}

/** What the admin's picker calls an affiliation; an exact track uses its own title. */
export function affiliationLabel(key: TeamAffiliation, sessions: readonly Pick<Session, 'id' | 'title'>[] = MOCK_SESSIONS): string {
  const t = teamTarget(key);
  if (t) return t.label;
  const found = sessionsOf(key, sessions);
  return found.length === 1 ? found[0].title : found.length ? trackBaseTitle(found[0].title) : 'A track no longer in the catalog';
}

export function teamLinkHref(key: TeamAffiliation): string {
  const target = teamTarget(key);
  return target?.kind === 'discipline'
    ? '/disciplines?verse=' + encodeURIComponent(target.discipline)
    : '/team/tracks/' + encodeURIComponent(key);
}

type SlotSession = TeamSession & Pick<Session, 'time' | 'capacity' | 'enrolled'>;

/**
 * Where a Team track link lands, never a choice between slots: the earliest
 * of its tracks with a seat left (Part 1, or Part 2 once Part 1 is full),
 * else the earliest. An exact-track link picks among the tracks it names; an
 * older curated key among every slot of that track.
 */
export function teamTrackDestination<T extends SlotSession>(key: string, sessions: readonly T[]): T | null {
  const target = teamTarget(key);
  const candidates = target ? (target.kind === 'track' ? teamTrackMatches(key as TeamLinkKey, sessions) : []) : sessionsOf(key, sessions);
  if (!candidates.length) return null;
  const ordered = orderTracksByTime([...candidates]);
  return ordered.find((s) => s.enrolled < s.capacity) ?? ordered[0];
}

/**
 * The admin's picker keeps exact tracks: an older curated track key on a
 * profile becomes every slot it matches (so "Product Design" ticks Part 1 and
 * Part 2), and a joined key splits. A curated key that matches nothing stays.
 */
export function expandAffiliations(keys: readonly TeamAffiliation[], sessions: readonly TeamSession[] = MOCK_SESSIONS): TeamAffiliation[] {
  const out: TeamAffiliation[] = [];
  for (const key of keys) {
    const target = teamTarget(key);
    const ids = target?.kind === 'track' ? teamTrackMatches(key as TeamLinkKey, sessions).map((s) => s.id) : sessionIdsOf(key);
    if (ids.length) ids.forEach((id) => out.push(sessionAffiliation(id)));
    else out.push(key);
  }
  return [...new Set(out)];
}

const normalize = (text: string) => text.toLowerCase()
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

export type TeamSession = Pick<Session, 'id' | 'title' | 'track'> & Partial<Pick<Session, 'trackName' | 'time'>>;

/** Use real catalog IDs, prefer exact titles, and never select a different discipline or format. */
export function teamTrackMatches<T extends TeamSession>(key: TeamLinkKey, sessions: readonly T[]): T[] {
  const target = TEAM_TARGETS[key];
  if (target.kind !== 'track') return [];
  const matches = sessions.filter((session) => {
    if (session.track !== target.discipline) return false;
    const title = normalize(session.title);
    const track = normalize(session.trackName ?? '');
    if (target.format && /\b(?:presentations?|exhibits?|workshops?)\b/.test(title)
      && !target.format.test(title)) return false;
    return (target.topic.test(title) || target.topic.test(track))
      && (!target.format || target.format.test(title) || target.format.test(track));
  });
  const aliases = new Set(target.aliases.map(normalize));
  const exact = matches.filter((session) => aliases.has(normalize(session.title)));
  return exact.length ? exact : matches;
}

export interface TeamTextPart { text: string; target?: TeamAffiliation }

/** Link only curated phrases, retaining every original character and punctuation mark. */
export function teamTextParts(text: string, mentions: readonly TeamMention[]): TeamTextPart[] {
  const phrases = [...mentions].filter((mention) => mention.text)
    .sort((a, b) => b.text.length - a.text.length);
  if (!phrases.length) return [{ text }];
  const escape = (value: string) => value.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&');
  const pattern = new RegExp(phrases.map((mention) => escape(mention.text)).join('|'), 'giu');
  const parts: TeamTextPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index;
    const end = start + match[0].length;
    if ((start > 0 && /[\p{L}\p{N}]/u.test(text[start - 1]))
      || (end < text.length && /[\p{L}\p{N}]/u.test(text[end]))) continue;
    if (start > cursor) parts.push({ text: text.slice(cursor, start) });
    const mention = phrases.find((phrase) => phrase.text.toLowerCase() === match[0].toLowerCase())!;
    parts.push({ text: match[0], target: mention.target });
    cursor = end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}

/** The discipline a link belongs to (a track's or the discipline itself); '' for a track not in the catalog. */
export function disciplineOf(key: TeamAffiliation, sessions: readonly Pick<Session, 'id' | 'track'>[] = MOCK_SESSIONS): string {
  return teamTarget(key)?.discipline ?? sessionsOf(key, sessions)[0]?.track ?? '';
}

/**
 * The Team's order: event organization leads (no discipline) first, then by
 * discipline in the site's order (TechVerse, VentureVerse, BioSphere,
 * NovaSphere, CivicVerse, ImagineX), a discipline's leads before its track
 * leads. Someone in two disciplines sits with the earlier one.
 */
export function sortTeam(members: readonly TeamMember[]): TeamMember[] {
  const order = Object.keys(VERSE_VIBES);
  const rank = (m: TeamMember) => {
    if (!m.affiliations.length) return [0, 0, 0];
    const first = Math.min(...m.affiliations.map((k) => order.indexOf(disciplineOf(k)) >>> 0));
    const leads = m.affiliations.some((k) => affiliationKind(k) === 'discipline' && order.indexOf(disciplineOf(k)) === first);
    return [1, first, leads ? 0 : 1];
  };
  return [...members].sort((a, b) => {
    const [ra, rb] = [rank(a), rank(b)];
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2];
  });
}

/** The EAF Team's order, as its president asked (Dec 22, 2026): these three first, the principals last, anyone else between. */
const EAF_FIRST = ['mr-paliwal', 'ms-deepa', 'reshma-kantesh'];
const EAF_LAST = ['jennifer-nikki', 'lenni-velez'];
const eafRank = (m: TeamMember) =>
  EAF_FIRST.includes(m.id) ? EAF_FIRST.indexOf(m.id) - EAF_FIRST.length : EAF_LAST.indexOf(m.id) + 1;

/** The Team split into its sections in display order: section leads first, then sortTeam's order (the EAF Team has its own). */
export function teamSections(members: readonly TeamMember[]) {
  const sorted = sortTeam(members);
  return TEAM_SECTIONS.map((s) => {
    const inSection = sorted.filter((m) => m.section === s.key);
    if (s.key === 'eaf') return { ...s, members: inSection.sort((a, b) => eafRank(a) - eafRank(b)) };
    return { ...s, members: [...inSection.filter((m) => m.leadsSection), ...inSection.filter((m) => !m.leadsSection)] };
  });
}

/** The member's main discipline (see sortTeam), or null for event organization leads. */
export function mainDiscipline(m: TeamMember): string | null {
  const order = Object.keys(VERSE_VIBES);
  const ds = m.affiliations.map((k) => disciplineOf(k)).filter(Boolean).sort((a, b) => (order.indexOf(a) >>> 0) - (order.indexOf(b) >>> 0));
  return ds[0] ?? null;
}

/**
 * The people leading in one discipline, for the Team tab on a discipline page
 * (Dec 19, 2026): everyone whose profile names the discipline or one of its
 * tracks, its discipline leads first, then its track leads, in Team order.
 */
export function teamForDiscipline(members: readonly TeamMember[], discipline: string): TeamMember[] {
  const inIt = members.filter((m) => m.affiliations.some((k) => disciplineOf(k) === discipline));
  const leads = (m: TeamMember) => m.affiliations.some((k) => affiliationKind(k) === 'discipline' && disciplineOf(k) === discipline);
  return [...inIt.filter(leads), ...inIt.filter((m) => !leads(m))];
}

/**
 * The phrases to link in a bio (Dec 19, 2026, when Team profiles moved into
 * the database): the curated ones from the submitted profile with this id,
 * plus each linked track or discipline's own name and aliases, so a bio an
 * admin or the member rewrote still links the tracks it names.
 */
export function teamMentions(
  id: string,
  affiliations: readonly TeamAffiliation[],
  curated: readonly { id: string; mentions: readonly TeamMention[] }[],
  sessions: readonly Pick<Session, 'id' | 'title'>[] = MOCK_SESSIONS,
): TeamMention[] {
  // An exact track replaces the curated key it came from, so its bio words
  // ("Product Design") lead to the member's own Parts.
  const exactTitles = new Map<string, string[]>();
  for (const key of affiliations) {
    for (const s of sessionsOf(key, sessions)) {
      const base = trackBaseTitle(s.title);
      exactTitles.set(base, [...(exactTitles.get(base) ?? []), s.id]);
    }
  }
  const out: TeamMention[] = [];
  const seen = new Set<string>();
  const add = (text: string, target: TeamAffiliation) => {
    if (!text || seen.has(text.toLowerCase())) return;
    seen.add(text.toLowerCase());
    out.push({ text, target });
  };
  // "Product Design (Part 2)" opens that Part; "Product Design" the member's Parts (Part 1 unless it is full).
  for (const [base, ids] of exactTitles) {
    const joined = `session:${[...new Set(ids)].join('+')}` as TeamAffiliation;
    for (const sid of ids) add(sessions.find((s) => s.id === sid)?.title ?? '', sessionAffiliation(sid));
    add(base, joined);
  }
  for (const m of curated.find((c) => c.id === id)?.mentions ?? []) {
    // A curated phrase for a track now picked exactly goes to the exact Parts.
    const t = teamTarget(m.target);
    const exact = t?.kind === 'track' ? [...exactTitles.entries()].find(([base]) => base.toLowerCase() === t.label.toLowerCase()) : undefined;
    add(m.text, exact ? (`session:${exact[1].join('+')}` as TeamAffiliation) : m.target);
  }
  for (const key of affiliations) {
    const t = teamTarget(key);
    if (!t) continue;
    for (const text of [t.label, ...(t.kind === 'track' ? t.aliases : [])]) add(text, key);
  }
  return out;
}
