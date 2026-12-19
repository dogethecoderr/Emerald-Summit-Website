// The Team profile an admin linked to the signed-in account (app repo
// team_accounts.sql), shared by the Team profile nudge and Edit profile.
// Null while loading, for anyone not linked, and before the SQL runs.
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchMyTeamMember } from '../services/team';
import type { TeamMember } from '../models/team';

const cache = new Map<string, Promise<TeamMember | null>>();

export function useMyTeamMember(): { member: TeamMember | null; reload: () => void } {
  const { profile } = useAuth();
  const uid = profile?.id ?? null;
  const [member, setMember] = useState<TeamMember | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!uid) { setMember(null); return; }
    let live = true;
    if (!cache.has(uid)) cache.set(uid, fetchMyTeamMember());
    void cache.get(uid)!.then((m) => { if (live) setMember(m); });
    return () => { live = false; };
  }, [uid, round]);

  const reload = useCallback(() => {
    if (uid) cache.delete(uid);
    setRound((r) => r + 1);
  }, [uid]);
  return { member, reload };
}

const dismissKey = (uid: string) => `team-profile-nudge-dismissed:${uid}`;

export function teamNudgeDismissed(uid: string): boolean {
  try { return localStorage.getItem(dismissKey(uid)) === '1'; } catch { return false; }
}

export function dismissTeamNudge(uid: string): void {
  try { localStorage.setItem(dismissKey(uid), '1'); } catch { /* private mode: it shows again next time */ }
}
