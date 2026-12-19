/**
 * Where to send someone once they finish signing up (or signing in).
 *
 * A signed-out visitor who taps "Add to my day" on a track is sent to sign
 * up; this remembers the track page they were on, so Home can bring them
 * straight back to it with "Add to my day" open. Kept in localStorage, not
 * the URL or router state, because Google and LinkedIn sign-in leave the site
 * and come back to /home.
 */
const KEY = 'es-return-after-sign-up';
/** Long enough to read the email code and answer the sign-up questions. */
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

export interface PendingReturn {
  /** The page to come back to: a path on this site, with its query. */
  path: string;
  /** The track to add once back. */
  sessionId: string;
  /** Its title, for the sign-in page's note. */
  title: string;
  at: number;
}

/** Only our own pages: a path, never another site (`//host`). */
function isOwnPath(path: unknown): path is string {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//');
}

export function rememberReturn(path: string, sessionId: string, title: string): void {
  if (!isOwnPath(path)) return;
  try {
    const value: PendingReturn = { path, sessionId, title, at: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage blocked: they land on Home as before */
  }
}

/** The remembered page, if one is waiting and not stale. Does not clear it. */
export function pendingReturn(): PendingReturn | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingReturn>;
    if (!isOwnPath(value.path) || typeof value.sessionId !== 'string'
      || typeof value.at !== 'number' || Date.now() - value.at > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return { path: value.path, sessionId: value.sessionId, title: value.title ?? '', at: value.at };
  } catch {
    return null;
  }
}

export function clearReturn(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
