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

/**
 * The same for a page that isn't a track: someone signed out opened
 * /pick-tracks (from an email, say). Kept apart from the track above, which
 * changes what sign-up itself shows; this one only matters once they reach
 * Home.
 */
const PAGE_KEY = 'es-return-page';

export function rememberPage(path: string): void {
  if (!isOwnPath(path)) return;
  try {
    localStorage.setItem(PAGE_KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    /* storage blocked: they land on Home as before */
  }
}

/** The remembered page, or null when there is none or it is stale. */
export function pendingPage(): string | null {
  try {
    const raw = localStorage.getItem(PAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as { path?: unknown; at?: unknown };
    if (isOwnPath(value.path) && typeof value.at === 'number' && Date.now() - value.at <= MAX_AGE_MS) return value.path;
    localStorage.removeItem(PAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

export function clearPage(): void {
  try {
    localStorage.removeItem(PAGE_KEY);
  } catch {
    /* ignore */
  }
}
