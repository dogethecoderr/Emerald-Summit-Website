// The "How the Summit works" diagram (components/HowTheSummitWorks.tsx): its
// words, and the example it draws from the real disciplines and tracks. The
// app says the same (lib/widgets/how_the_summit_works.dart); keep them in step.
import { countWord, USER_DISCIPLINES, type DisciplineInfo } from './disciplines';
import { trackGroups } from './expertTracks';
import type { Session } from './sessions';
import { trackSpan } from './summitDay';

export const HOW_IT_WORKS_TITLE = 'How the Summit works';

export interface HowStep {
  title: string;
  text: string;
}

/** The three steps, for visitors or for an expert signing up. */
export function howSteps(audience: 'visitor' | 'expert', disciplines = USER_DISCIPLINES.length): [HowStep, HowStep, HowStep] {
  const count = countWord(disciplines);
  return audience === 'expert'
    ? [
        { title: 'Choose a discipline', text: `The Summit has ${count}, each covering a different field. Start with the one closest to your work.` },
        { title: 'Choose some tracks', text: "Each discipline has its own tracks. A track is a session on one topic. Pick the ones you'd like to serve in." },
        { title: 'Make your own schedule', text: 'Your tracks go on your schedule for the day. You can add others to watch, from any discipline.' },
      ]
    : [
        { title: "Choose a discipline you're interested in", text: `There are ${count}, each covering a different field, like life sciences or the arts.` },
        { title: 'Choose some tracks you like', text: 'Each discipline has its own tracks. A track is a session on one topic.' },
        { title: 'Make your own schedule', text: 'The tracks you add make up your Summit day. You can mix tracks from any discipline.' },
      ];
}

export interface HowExample {
  discipline: DisciplineInfo | null;
  /** Up to three of its tracks, earliest first, and which are ticked. */
  tracks: { session: Session; ticked: boolean }[];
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
  const start = (s: Session) => trackSpan(s)?.start ?? 0;
  return {
    discipline,
    tracks: own.filter((s) => ticked.includes(s) || s === spare).map((session) => ({ session, ticked: ticked.includes(session) })),
    day: [...ticked, ...(other ? [other] : [])].sort((a, b) => start(a) - start(b)),
  };
}
