// Whether a track's time clashes with one already on the viewer's day, so its
// Add to my day can be greyed out before the server refuses it. Only while
// time conflicts are on (summit_settings.schedule_conflicts_on). A track that
// overlaps their team's exhibit is not a clash: they can add it after a
// warning (models/exhibitTeams.ts).
import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSchedule } from '../context/ScheduleContext';
import { useSiteSwitches } from '../services/siteSwitches';
import { dayOverlap, type DayOverlap } from '../models/exhibitTeams';
import { addModesForRole, DEFAULT_MAX_TEAM_SIZE, participationClosed, participationGradeBlock, teamsAllowed } from '../models/registration';
import { MOCK_SESSIONS, type Session } from '../models/sessions';

/** Shown on a greyed-out Add to my day. */
export const SCHEDULE_CONFLICT_MESSAGE = 'This track conflicts with the time of another track that is already on your schedule.';

/** How each track's time fits the viewer's day. */
export function useDayOverlap(): (s: Session) => DayOverlap {
  const { profile } = useAuth();
  const { mySchedule, expertSchedule, spectating, volunteerSchedule, exhibitTeams } = useSchedule();
  const { scheduleConflictsOn } = useSiteSwitches();
  const role = profile?.role as string | undefined;
  const grade = profile?.details?.grade;
  return useCallback(
    (s: Session) => {
      if (!scheduleConflictsOn || [mySchedule, expertSchedule, spectating, volunteerSchedule].some((ids) => ids.includes(s.id))) {
        return { kind: 'none' };
      }
      const canTeamUp = addModesForRole(role).includes('participate')
        && !s.spectateOnly
        && s.askQuestions !== false
        && teamsAllowed(s.maxTeamSize ?? DEFAULT_MAX_TEAM_SIZE)
        && !participationClosed(s.participantDeadline)
        && participationGradeBlock(grade, s.allowEighthGraders) == null;
      return dayOverlap(s, MOCK_SESSIONS, {
        participating: mySchedule,
        attending: [...expertSchedule, ...spectating],
        managing: volunteerSchedule,
        exhibitTeams,
      }, canTeamUp);
    },
    [scheduleConflictsOn, mySchedule, expertSchedule, spectating, volunteerSchedule, exhibitTeams, role, grade],
  );
}

export function useScheduleConflict(): (s: Session) => boolean {
  const overlap = useDayOverlap();
  return useCallback((s: Session) => overlap(s).kind === 'blocked', [overlap]);
}
