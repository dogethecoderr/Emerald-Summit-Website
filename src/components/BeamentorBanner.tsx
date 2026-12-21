// Shown across the top of the app to an expert who ticked BeAMentor and is
// waiting for an organizer to verify their expert profile (not their BeAMentor
// clearance, which organizers track separately and the expert never sees). Once they press X it never comes
// back: the dismissal is saved on their account (auth user_metadata), so a
// reload, another browser or another device keeps it hidden. A copy in
// localStorage hides it at once, before the account save finishes.
import { Clock, X } from '@/components/icons';
import { useAuth } from '../context/AuthContext';
import { awaitingBeamentorVerification } from '../models/beamentor';
import { useAccountDismissal } from '../hooks/useAccountDismissal';

/** The user_metadata flag set when an expert closes the banner. */
export const BANNER_DISMISSED_FLAG = 'beamentor_banner_dismissed';

export default function BeamentorBanner() {
  const { profile } = useAuth();
  const waiting = awaitingBeamentorVerification(profile);
  const [dismissed, dismiss] = useAccountDismissal(BANNER_DISMISSED_FLAG, waiting);

  if (dismissed || !waiting) return null;

  return (
    <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <p className="min-w-0 flex-1 leading-relaxed">
        <span className="font-semibold">BeAMentor submitted.</span>{' '}
        A Summit organizer will check your expert profile next. You will get a notification once your profile is verified.
      </p>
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
