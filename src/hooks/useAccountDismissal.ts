// A banner's X that holds for good: the dismissal is saved on the account
// (auth user_metadata[flag] = true), so a reload, another browser or another
// device keeps it hidden. A localStorage copy (`<flag>:<user id>`) hides it at
// once, before the account save finishes, and an in-memory copy covers a tab
// where storage is blocked. Used by the BeAMentor and no-track banners.
//
// The session's copy of user_metadata only changes when its token refreshes
// (up to an hour), so a banner closed in the app would linger here. While a
// banner would show, the account is read again (getUser) when the page opens
// and each time the tab comes back into view. The app does the same
// (account_banners.dart).
import { useEffect, useState } from 'react';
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

// One read serves every banner on the page, and a focus and a visibility
// change landing together.
const READ_REUSE_MS = 5000;
let lastRead: { at: number; result: Promise<Record<string, unknown> | null> } | null = null;

function readAccountMetadata(): Promise<Record<string, unknown> | null> {
  if (!supabase) return Promise.resolve(null);
  const now = Date.now();
  if (lastRead && now - lastRead.at < READ_REUSE_MS) return lastRead.result;
  const result = supabase.auth
    .getUser()
    .then(({ data }) => (data.user?.user_metadata as Record<string, unknown> | undefined) ?? null)
    .catch(() => null);
  lastRead = { at: now, result };
  return result;
}

/** For tests: forget the last account read. */
export function resetAccountReadForTests() {
  lastRead = null;
}

/**
 * [dismissed, dismiss] for the signed-in account. Always dismissed with no
 * account. `active` is whether the banner would show otherwise; only then is
 * the account read again.
 */
export function useAccountDismissal(flag: string, active = true): [boolean, () => void] {
  const { session, profile } = useAuth();
  const userId = profile?.id ?? '';
  const key = `${flag}:${userId}`;
  const onAccount = session?.user?.user_metadata?.[flag] === true;
  const [dismissedHere, setDismissedHere] = useState(() => (userId ? dismissedOnThisBrowser(key) : false));
  const [closedElsewhere, setClosedElsewhere] = useState<string | null>(null);
  const dismissed = !userId || onAccount || dismissedHere || closedElsewhere === key;

  useEffect(() => {
    if (!active || dismissed) return;
    let live = true;
    const check = () => {
      if (document.visibilityState === 'hidden') return;
      void readAccountMetadata().then((meta) => {
        if (live && meta?.[flag] === true) setClosedElsewhere(key);
      });
    };
    check();
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      live = false;
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [active, dismissed, flag, key]);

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

  return [dismissed, dismiss];
}
