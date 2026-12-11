// Whether a track's time clashes with one already on the viewer's day, so its
// Add to my day can be greyed out before the server refuses it. Only while
// time conflicts are on (summit_settings.schedule_conflicts_on).
import { useCallback, useMemo } from 'react';
import { useSchedule } from '../context/ScheduleContext';
import { useSiteSwitches } from '../services/siteSwitches';
import { MOCK_SESSIONS, type Session } from '../models/sessions';
import { conflictingSession } from '../models/suggested';

/** Shown on a greyed-out Add to my day. */
export const SCHEDULE_CONFLICT_MESSAGE = 'This track conflicts with the time of another track that is already on your schedule.';

export function useScheduleConflict(): (s: Session) => boolean {
  const { mySchedule, expertSchedule, spectating, volunteerSchedule } = useSchedule();
  const { scheduleConflictsOn } = useSiteSwitches();
  const onMyDay = useMemo(
    () => new Set([...mySchedule, ...expertSchedule, ...spectating, ...volunteerSchedule]),
    [mySchedule, expertSchedule, spectating, volunteerSchedule],
  );
  return useCallback(
    (s: Session) => scheduleConflictsOn && !onMyDay.has(s.id) && conflictingSession(s, MOCK_SESSIONS, onMyDay) != null,
    [scheduleConflictsOn, onMyDay],
  );
}
