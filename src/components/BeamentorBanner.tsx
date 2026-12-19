// Shown across the top of the app to an expert who ticked BeAMentor and is
// waiting for an organizer to verify it. Once they press X it never comes
// back: the dismissal is saved on their account (auth user_metadata), so a
// reload, another browser or another device keeps it hidden. A copy in
// localStorage hides it at once, before the account save finishes.
import { Link } from 'react-router-dom';
import { Clock, X } from '@/components/icons';
import { useAuth } from '../context/AuthContext';
import { awaitingBeamentorVerification } from '../models/beamentor';
import { useAccountDismissal } from '../hooks/useAccountDismissal';

/** The user_metadata flag set when an expert closes the banner. */
export const BANNER_DISMISSED_FLAG = 'beamentor_banner_dismissed';

export default function BeamentorBanner() {
  const { profile } = useAuth();
  const [dismissed, dismiss] = useAccountDismissal(BANNER_DISMISSED_FLAG);

  if (dismissed || !awaitingBeamentorVerification(profile)) return null;

  return (
    <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
        <p className="min-w-0 flex-1 leading-relaxed">
          <span className="font-semibold">BeAMentor submitted.</span>{' '}
          It is waiting to be verified by a Summit organizer. You will get a notification once it is verified.
          Until then, you may register for tracks to serve as an expert in.
        </p>
        <Link
          to="/disciplines"
          className="shrink-0 rounded-full bg-amber-500 px-4 py-1.5 text-sm font-semibold text-black transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Register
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
