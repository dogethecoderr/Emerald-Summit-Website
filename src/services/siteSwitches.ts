// Two website switches kept on the shared backend, in the summit_settings row
// (app repo, supabase/website_switches.sql), so the organizers can flip them
// in Supabase without a deploy:
//
//   website_registration_open   false: "Add to my day" is greyed out on session
//                               and track pages, with REGISTRATION_CLOSED_MESSAGE
//                               on hover. Signing in and browsing still work.
//   website_show_session_times  false: session times, lengths and participant
//                               deadlines read "TBD", and Home has no countdown.
//
// Both stay off until the backend says true, so a missing column, a failed
// read or a slow network never opens registration or shows times by accident.
// The mobile app doesn't read these columns.
//
// Two more, read separately so a missing column can't close registration
// (app repo, supabase/participation_cap.sql). register_for_session enforces
// both; the website only uses them for its wording and suggestions:
//
//   max_participating           how many tracks a person can participate in
//                               (3 for now; null = no cap). Spectating is
//                               never capped.
//   schedule_conflicts_on       false while track times are not final:
//                               overlapping tracks can be added.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '../lib/supabase';

export interface SiteSwitches {
  registrationOpen: boolean;
  showTimes: boolean;
  /** Cap on tracks a person participates in, or null for none (or unknown). */
  maxParticipating: number | null;
  /** True once track times are final and overlapping sign-ups are refused. */
  scheduleConflictsOn: boolean;
  /** False until the backend has answered (or failed to). */
  loaded: boolean;
}

export const SWITCHES_OFF: SiteSwitches = {
  registrationOpen: false, showTimes: false, maxParticipating: null, scheduleConflictsOn: false, loaded: false,
};

/** Shown on the greyed-out "Add to my day" buttons while registration is closed. */
export const REGISTRATION_CLOSED_MESSAGE = 'Registration is closed right now';

/** What a hidden time, length or deadline reads as. */
export const TBD = 'TBD';

/** Never throws: anything but an explicit true reads as off. */
export async function fetchSiteSwitches(): Promise<SiteSwitches> {
  return (await readSwitches()) ?? { ...SWITCHES_OFF, loaded: true };
}

/** What the database says, or null when it couldn't be read. */
async function readSwitches(): Promise<SiteSwitches | null> {
  const off = { ...SWITCHES_OFF, loaded: true };
  if (!supabase) return off;
  try {
    const { data, error } = await supabase
      .from('summit_settings')
      .select('website_registration_open, website_show_session_times')
      .limit(1)
      .maybeSingle();
    if (error) return null;
    if (!data) return off;
    const row = data as { website_registration_open?: unknown; website_show_session_times?: unknown };
    return {
      ...off,
      ...(await fetchRegistrationRules()),
      registrationOpen: row.website_registration_open === true,
      showTimes: row.website_show_session_times === true,
    };
  } catch {
    return null;
  }
}

/** max_participating and schedule_conflicts_on. Unreadable, overlaps are refused: the database refuses them unless told not to, and the app reads it the same way. */
async function fetchRegistrationRules(): Promise<Pick<SiteSwitches, 'maxParticipating' | 'scheduleConflictsOn'>> {
  const fallback = { maxParticipating: null, scheduleConflictsOn: true };
  try {
    const { data, error } = await supabase!
      .from('summit_settings')
      .select('max_participating, schedule_conflicts_on')
      .limit(1)
      .maybeSingle();
    if (error || !data) return fallback;
    const row = data as { max_participating?: unknown; schedule_conflicts_on?: unknown };
    return {
      maxParticipating: typeof row.max_participating === 'number' ? row.max_participating : null,
      scheduleConflictsOn: row.schedule_conflicts_on === true,
    };
  } catch {
    return fallback;
  }
}

let current: SiteSwitches = SWITCHES_OFF;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: SiteSwitches) {
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-read when the tab comes back after this long, so an open tab sees registration open. */
const STALE_MS = 2 * 60 * 1000;
let readAt = 0;
let watching = false;

/** Seconds until each next try, after a read that failed. */
const RETRY_S = [3, 10, 30, 60];
let retries = 0;

function read() {
  readAt = Date.now();
  pending = readSwitches().then((next) => {
    if (next) {
      retries = 0;
      publish(next);
      return;
    }
    // A dropped request doesn't close registration for someone who already has an answer.
    if (!current.loaded) publish({ ...SWITCHES_OFF, loaded: true });
    if (retries < RETRY_S.length) window.setTimeout(read, RETRY_S[retries++] * 1000);
  });
}

/** The switches, shared by every caller: read on first use, and again when a tab left open comes back. */
export function useSiteSwitches(): SiteSwitches {
  const value = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    if (!pending) read();
    if (watching || typeof document === 'undefined') return;
    watching = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && pending && Date.now() - readAt > STALE_MS) read();
    });
  }, []);
  return value;
}

/** Test hook: set the switches without reading the backend. */
export function setSiteSwitchesForTests(next: Partial<SiteSwitches> | null): void {
  if (next === null) {
    pending = null;
    publish(SWITCHES_OFF);
    return;
  }
  pending = Promise.resolve();
  publish({ ...SWITCHES_OFF, loaded: true, ...next });
}
