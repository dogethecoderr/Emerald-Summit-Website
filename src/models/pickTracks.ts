// How a person joins each track they tick on Pick your tracks at sign-up
// (pages/PickTracksPage.tsx; the app's lib/models/track_joins.dart follows the
// same rules). Everyone but spectators and experts starts on Participate and
// can switch a track to Spectate. Where nobody can participate, it is
// Spectate, with the reason. Where an 8th grader can't, it is Spectate and
// Participate isn't shown. register_for_session enforces all of it again.
import {
  addModesForRole, participationClosed, participationGradeBlock, registrationAsksAnything,
  type ProjectChoice,
} from './registration';
import type { Session } from './sessions';

export type JoinType = 'participant' | 'spectator';

export interface TrackJoin {
  id: string;
  type: JoinType;
  /** Whether to show the Participate or Spectate switch. */
  choice: boolean;
  /** Why Participate is greyed out on the switch, or null. */
  block: string | null;
}

/** Whether the role chooses between participating and spectating. Spectators only watch. */
export function choosesHowToJoin(role: string | undefined): boolean {
  return addModesForRole(role).includes('participate');
}

/** Why nobody can participate in a track, or null. */
export function participateBlock(s: Session): string | null {
  if (s.spectateOnly) return 'This track is spectate only.';
  if (participationClosed(s.participantDeadline)) return 'Sign-up to participate has closed. You can spectate.';
  return null;
}

/**
 * How each ticked track is joined, in the order they were ticked. `cap` is
 * summit_settings.max_participating (null = none) and `participating` how
 * many tracks they already participate in; past it, the rest are spectated.
 */
export function trackJoins(
  picked: Iterable<string>,
  opts: {
    role: string | undefined;
    sessions: Session[];
    /** What they switched a track to; the rest start on Participate. */
    choices: Record<string, JoinType | undefined>;
    grade: unknown;
    cap: number | null;
    participating: number;
  },
): TrackJoin[] {
  const chooses = choosesHowToJoin(opts.role);
  const middleSchool = participationGradeBlock(opts.grade, false) != null;
  let count = opts.participating;
  return [...picked].flatMap((id): TrackJoin[] => {
    const s = opts.sessions.find((x) => x.id === id);
    if (!s) return [];
    if (!chooses) return [{ id, type: 'spectator', choice: false, block: null }];
    const wants = opts.choices[id] ?? 'participant';
    let block = participateBlock(s);
    if (participationGradeBlock(opts.grade, s.allowEighthGraders) || (middleSchool && block)) {
      return [{ id, type: 'spectator', choice: false, block: null }];
    }
    if (block == null && opts.cap != null && count >= opts.cap) {
      block = `You can participate in up to ${opts.cap} tracks for now. You can spectate this one.`;
    }
    const type: JoinType = block ? 'spectator' : wants;
    if (type === 'participant') count += 1;
    return [{ id, type, choice: true, block }];
  });
}

/**
 * The project answer for a track that asks nothing, as on a track page:
 * none when its questions are off, or solo with no name.
 */
export function silentProject(s: Session): ProjectChoice | undefined {
  return s.askQuestions === false || registrationAsksAnything(s) ? undefined : { action: 'solo', projectName: '' };
}

export const PICK_TRACKS_PATH = '/pick-tracks';

/**
 * Where a new account goes when its sign-up questions are done. Experts go
 * on to BeAMentor through Home, and pick tracks after it. Someone who came
 * from a track's Add to my day goes back to that track, also through Home.
 */
export function afterSignUpPath(role: string | undefined, returning: boolean): string {
  return returning || role === 'expert' ? '/home' : PICK_TRACKS_PATH;
}
