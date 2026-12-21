// Shown across the top of the app to an expert who is in no track yet, for
// example after Skip for now on the Pick your tracks sign-up step, or when
// track sign-up was closed then (Dec 19, 2026). Explore tracks opens the
// disciplines page. It goes away by itself once they serve in a track, and
// once they press X it never comes back (saved on the account, like the
// BeAMentor banner, which can show under it).
import { Link } from 'react-router-dom';
import { CalendarDays, X } from '@/components/icons';
import { useAuth } from '../context/AuthContext';
import { useSchedule } from '../context/ScheduleContext';
import { useAccountDismissal } from '../hooks/useAccountDismissal';

/** The user_metadata flag set when an expert closes the banner. */
export const NO_TRACK_BANNER_DISMISSED_FLAG = 'expert_no_track_banner_dismissed';

export const NO_TRACK_BANNER_TEXT =
  "You haven't selected a track to serve as an expert in yet. Please select one that suits your schedule.";

export default function ExpertNoTrackBanner() {
  const { profile } = useAuth();
  const { saved, loading, scheduleError, expertSchedule } = useSchedule();
  // Only once their saved schedule has loaded, so it never flashes for an expert who has tracks.
  const noTrack = saved && !loading && scheduleError == null && expertSchedule.length === 0;
  const shows = noTrack && profile?.role === 'expert' && profile.expert_status === 'approved';
  const [dismissed, dismiss] = useAccountDismissal(NO_TRACK_BANNER_DISMISSED_FLAG, shows);
  if (dismissed || !shows) return null;

  return (
    <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald/30 bg-emerald/10 px-4 py-3 text-sm">
      <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
        <p className="min-w-0 flex-1 leading-relaxed">{NO_TRACK_BANNER_TEXT}</p>
        <Link
          to="/disciplines"
          className="shrink-0 rounded-full bg-emerald px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Explore tracks
        </Link>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="-m-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
