// "You're on the Summit Team" (Dec 19, 2026): once an admin links someone's
// account to their Team profile, Home and Profile show this note until they
// dismiss it or save their Team profile. It opens the "Your Team profile"
// section of Edit profile.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Team, X } from '@/components/icons';
import { useAuth } from '../context/AuthContext';
import { dismissTeamNudge, teamNudgeDismissed, useMyTeamMember } from '../hooks/useMyTeamMember';

export const TEAM_NUDGE = "You're on the Summit Team. Check your Team profile.";

export default function TeamProfileNudge({ className = '' }: { className?: string }) {
  const { profile } = useAuth();
  const { member } = useMyTeamMember();
  const uid = profile?.id;
  const [hidden, setHidden] = useState(() => (uid ? teamNudgeDismissed(uid) : true));
  if (!uid || !member || hidden || teamNudgeDismissed(uid)) return null;

  return (
    <div role="status" className={`flex items-start gap-3 rounded-2xl border border-emerald/40 bg-emerald/10 p-4 ${className}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald/15 text-emerald"><Team className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">{TEAM_NUDGE}</p>
        <p className="mt-0.5 text-muted-foreground">
          Your card is on the Team page{member.affiliations.length ? ' and on the discipline pages you lead' : ''}. You can change your bio and photo.
        </p>
        <Link to="/account/edit#team-profile" className="mt-1.5 inline-block font-medium text-emerald hover:underline">
          Check your Team profile
        </Link>
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => { dismissTeamNudge(uid); setHidden(true); }}
        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
