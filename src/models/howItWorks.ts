// The "How the Summit works" diagram (components/HowTheSummitWorks.tsx): its
// words, and the example it draws from the real disciplines and tracks. The
// app says the same (lib/widgets/how_the_summit_works.dart); keep them in step.
import { countWord, USER_DISCIPLINES, type DisciplineInfo } from './disciplines';
import { trackGroups } from './expertTracks';
import type { Session } from './sessions';
import { trackSpan } from './summitDay';

export const HOW_IT_WORKS_TITLE = 'How the Summit works';

/** Who the diagram talks to: a website visitor, or someone picking tracks at sign-up. */
export type HowAudience = 'visitor' | 'participant' | 'spectator' | 'expert';

export interface HowStep {
  title: string;
  text: string;
  /** The ways to join a track, under the tracks step. */
  joins?: { type: 'participant' | 'spectator'; title: string; text: string }[];
}

/** Participants, volunteers and organizers choose one of these for each track. */
export const HOW_TO_JOIN: NonNullable<HowStep['joins']> = [
  { type: 'participant', title: 'Participate', text: 'Take part, solo or with a team. Most tracks ask about your project.' },
  { type: 'spectator', title: 'Spectate', text: 'Watch and follow along. No project needed.' },
];

/** The three steps, worded for who is reading. */
export function howSteps(audience: HowAudience, disciplines = USER_DISCIPLINES.length): [HowStep, HowStep, HowStep] {
  const count = countWord(disciplines);
  switch (audience) {
    case 'expert':
      return [
        { title: 'Choose a discipline', text: `The Summit has ${count}, each covering a different field. Start with the one closest to your work.` },
        { title: 'Choose some tracks', text: "Each discipline has its own tracks. A track is a session on one topic. Pick the ones you'd like to serve in." },
        { title: 'Make your own schedule', text: 'Your tracks go on your schedule for the day. You can add others to watch, from any discipline.' },
      ];
    case 'participant':
      return [
        { title: 'Choose a discipline', text: `The Summit has ${count}, each covering a different field. Start with the one you like most.` },
        { title: 'Choose some tracks', text: 'Each discipline has its own tracks. A track is a session on one topic. For each one you pick, choose how to join:', joins: HOW_TO_JOIN },
        { title: 'Make your own schedule', text: 'Your tracks go on your schedule for the day. You can mix tracks from any discipline.' },
      ];
    case 'spectator':
      return [
        { title: 'Choose a discipline', text: `The Summit has ${count}, each covering a different field. Start with the one you like most.` },
        { title: 'Choose some tracks', text: "Each discipline has its own tracks. A track is a session on one topic. Pick the ones you'd like to watch." },
        { title: 'Make your own schedule', text: 'Your tracks go on your schedule for the day. You can mix tracks from any discipline.' },
      ];
    default:
      return [
        { title: "Choose a discipline you're interested in", text: `There are ${count}, each covering a different field, like life sciences or the arts.` },
        { title: 'Choose some tracks you like', text: 'Each discipline has its own tracks. A track is a session on one topic. For each one, choose how to join:', joins: HOW_TO_JOIN },
        { title: 'Make your own schedule', text: 'The tracks you add make up your Summit day. You can mix tracks from any discipline.' },
      ];
  }
}

export interface HowExample {
  discipline: DisciplineInfo | null;
  /** Up to three of its tracks, earliest first, which are ticked, and how each ticked one is joined. */
  tracks: { session: Session; ticked: boolean; join: 'participant' | 'spectator' | null }[];
  /** The ticked ones and one from another discipline, earliest first. None overlap. */
  day: Session[];
}

function overlap(a: Session, b: Session): boolean {
  const x = trackSpan(a);
  const y = trackSpan(b);
  return x != null && y != null && x.start < y.end && y.start < x.end;
}

/** An example day that could really be booked: no two of its tracks overlap. */
export function howExample(sessions: Session[], name?: string | null): HowExample {
  const groups = trackGroups(sessions);
  const group = groups.find((g) => g.discipline.name === name) ?? (name ? undefined : groups.find((g) => g.tracks.length > 1) ?? groups[0]);
  const discipline = group?.discipline ?? USER_DISCIPLINES.find((d) => d.name === name) ?? USER_DISCIPLINES[0] ?? null;
  const own = group?.tracks ?? [];
  const first = own[0];
  const second = first && own.find((s) => s !== first && !overlap(s, first));
  const ticked = [first, second].filter((s): s is Session => s != null);
  const spare = own.find((s) => !ticked.includes(s));
  const other = groups
    .filter((g) => g !== group)
    .flatMap((g) => g.tracks)
    .find((s) => ticked.every((t) => !overlap(s, t)));
  // One to participate in (never a spectate-only track) and one to watch.
  const taking = ticked.find((s) => !s.spectateOnly);
  const start = (s: Session) => trackSpan(s)?.start ?? 0;
  return {
    discipline,
    tracks: own.filter((s) => ticked.includes(s) || s === spare).map((session) => ({
      session,
      ticked: ticked.includes(session),
      join: !ticked.includes(session) ? null : session === taking ? 'participant' as const : 'spectator' as const,
    })),
    day: [...ticked, ...(other ? [other] : [])].sort((a, b) => start(a) - start(b)),
  };
}
