// A banner's X that holds for good: the dismissal is saved on the account
// (auth user_metadata[flag] = true), so a reload, another browser or another
// device keeps it hidden. A localStorage copy (`<flag>:<user id>`) hides it at
// once, before the account save finishes, and an in-memory copy covers a tab
// where storage is blocked. Used by the BeAMentor and no-track banners.
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const dismissedInMemory = new Set<string>();

function dismissedOnThisBrowser(key: string): boolean {
  if (dismissedInMemory.has(key)) return true;
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/** [dismissed, dismiss] for the signed-in account. Always dismissed with no account. */
export function useAccountDismissal(flag: string): [boolean, () => void] {
  const { session, profile } = useAuth();
  const userId = profile?.id ?? '';
  const key = `${flag}:${userId}`;
  const onAccount = session?.user?.user_metadata?.[flag] === true;
  const [dismissedHere, setDismissedHere] = useState(() => (userId ? dismissedOnThisBrowser(key) : false));

  const dismiss = () => {
    if (!userId) return;
    dismissedInMemory.add(key);
    try {
      localStorage.setItem(key, '1');
    } catch {
      // Storage blocked: the in-memory copy covers this tab.
    }
    setDismissedHere(true);
    // Best effort: if this fails, this browser still remembers.
    void supabase?.auth.updateUser({ data: { [flag]: true } }).catch(() => {});
  };

  return [!userId || onAccount || dismissedHere, dismiss];
}
