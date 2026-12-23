import { supabase } from '../lib/supabase';
import type { Person, Visibility } from '../models/people';
import type { PersonStatus } from '../models/personStatus';
import type { User } from '@supabase/supabase-js';
import { isDevLoginEnabled } from '../lib/devLogin';
import { shrinkToJpeg } from '../lib/shrinkImage';
import { SIGN_IN_ROLES, VOLUNTEER_SUBTYPE_LABELS, notEligibleMessage, roleByName } from '../models/roles';

export type Profile = {
  id: string;
  email: string;
  name?: string;
  role?: string;
  phone?: string;
  discipline?: string | null;
  bio?: string;
  profile_setup_complete: boolean;
  org?: string;
  directory_visible?: boolean;
  email_visible?: Visibility;
  phone_visible?: Visibility;
  bio_visible?: Visibility;
  created_at?: string;
  updated_at?: string;
  checked_in_at?: string;
  details?: Record<string, unknown>;
  expert_status?: string | null;
  // Set from the Allowed Volunteers sheet by the users_role_allowlist trigger
  // (README: Volunteer and admin allowlist). The client never writes these.
  volunteer_subtype?: VolunteerSubtype | null;
  /** Discipline ids this volunteer manages; ['*'] means every discipline. */
  managed_disciplines?: string[];
  can_edit_sessions?: boolean;
  can_post_announcements?: boolean;
  can_check_in_front_desk?: boolean;
  notifications_enabled?: boolean;
  /** Email updates in Profile; absent until one_time_emails.sql runs. */
  email_updates?: boolean;
  expert_queue_seen_at?: string | null;
  /** The Code of Conduct version agreed to; absent until code_of_conduct.sql runs. */
  code_of_conduct_version?: string | null;
  code_of_conduct_agreed_at?: string | null;
  /** The Code of Conduct's photo permission answer; null if not answered. */
  photo_consent?: boolean | null;
  /** BeAMentor clearance (expert_beamentor.sql); absent until that SQL runs. */
  beamentor_submitted_at?: string | null;
  beamentor_verified_at?: string | null;
};

/** What a student adds at registration, beyond the basic profile. */
export interface RegistrationDetails {
  grade?: number | null;
  school?: string;
  teamName?: string;
  teammates?: string[];
  projectTitle?: string;
  projectOverview?: string;
  track?: string | null;
}

/** A row of public.student_registrations (20261101120000_student_registrations.sql). */
interface RegistrationRow {
  grade: number | null;
  school: string | null;
  team_name: string | null;
  /** The other people on the team; empty when competing solo. */
  teammates: string[];
  /** Planned track within users.discipline. Reserves no sessions. */
  track: string | null;
  project_title: string | null;
  project_overview: string | null;
}

function registrationFromRow(row: RegistrationRow): RegistrationDetails {
  return {
    grade: row.grade == null ? null : Number(row.grade),
    school: row.school ?? undefined,
    teamName: row.team_name ?? undefined,
    teammates: row.teammates ?? [],
    track: row.track,
    projectTitle: row.project_title ?? undefined,
    projectOverview: row.project_overview ?? undefined,
  };
}

function registrationColumns(details: RegistrationDetails): RegistrationRow {
  return {
    grade: details.grade ?? null,
    school: details.school?.trim() || null,
    team_name: details.teamName?.trim() || null,
    teammates: (details.teammates ?? []).map((n) => n.trim()).filter(Boolean),
    project_title: details.projectTitle?.trim() || null,
    project_overview: details.projectOverview?.trim() || null,
    track: details.track || null,
  };
}

export type VolunteerSubtype = 'eaf_ambassador' | 'student_volunteer' | 'parent_volunteer';

export interface ProfileSettings {
  org: string;
  directoryVisible: boolean;
  emailVisible: Visibility;
  phoneVisible: Visibility;
  bioVisible: Visibility;
}

export const DEFAULT_PROFILE_SETTINGS: ProfileSettings = {
  org: 'Emerald High School',
  directoryVisible: true,
  emailVisible: 'private',
  phoneVisible: 'private',
  bioVisible: 'private',
};

const PENDING_ROLE_KEY = 'pending_user_role';

/** Every auth path needs a configured client. */
function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and ' +
        'VITE_SUPABASE_PUBLISHABLE_KEY.',
    );
  }
  return supabase;
}

const GOOGLE_SIGN_IN_ROLES = SIGN_IN_ROLES.map((r) => r.name);

const LOAD_FAILED_MESSAGE = "We couldn't load your account. Try signing in again.";

/**
 * A sign-in that must not continue: the role was refused, or the account
 * couldn't be loaded. AuthContext signs out and shows `message`; the person
 * is never left signed in under some other role.
 */
export class SignInRefusedError extends Error {
  constructor(
    message: string,
    readonly role: string | null = null,
  ) {
    super(message);
    this.name = 'SignInRefusedError';
  }
}

function refused(roleName: string): SignInRefusedError {
  return new SignInRefusedError(notEligibleMessage(roleName), roleName);
}

export function savePendingRole(roleName: string): void {
  localStorage.setItem(PENDING_ROLE_KEY, roleName);
}

export function takePendingRole(): string | null {
  const value = localStorage.getItem(PENDING_ROLE_KEY);
  if (value == null) return null;
  localStorage.removeItem(PENDING_ROLE_KEY);
  return value;
}

/** Map the shared mobile profile into the website's existing view model. */
export function profileFromRow(row: Record<string, any>): Profile {
  const details = row.details && typeof row.details === 'object' ? row.details : {};
  return {
    ...row,
    id: row.id,
    email: row.email ?? '',
    name: row.full_name ?? '',
    role: row.role === 'parentSpectator' ? 'attendee' : row.role,
    profile_setup_complete: row.onboarded === true,
    details,
    phone: details.phone ?? '',
    bio: details.bio ?? details.expertise ?? '',
    org: details.school ?? '',
    discipline: details.discipline ?? null,
  };
}

export function storedRole(role: string): string {
  return role === 'attendee' ? 'parentSpectator' : role === 'ambassador' ? 'volunteer' : role;
}

// AuthContext asks twice on load (getSession and onAuthStateChange). Both
// share one request, so only one of them consumes the pending role; before,
// the second could create the account as a participant.
const inFlight = new Map<string, Promise<Profile>>();

/** Read the same server-owned profile as the mobile app. Never insert a second account. */
export function getCurrentProfile(user: User): Promise<Profile> {
  const pending = inFlight.get(user.id);
  if (pending) return pending;
  const request = loadProfile(user).finally(() => inFlight.delete(user.id));
  inFlight.set(user.id, request);
  return request;
}

async function loadProfile(user: User): Promise<Profile> {
  const testAccount = takeTestAccountSignIn();
  // A test account gets its role from the allowlist or its email, not the page.
  const requested = testAccount ? null : takePendingRole();
  if (requested && !GOOGLE_SIGN_IN_ROLES.includes(requested)) throw refused(requested);
  const client = requireSupabase();
  const { data, error } = await client.from('profiles').select('*').eq('id', user.id).maybeSingle();
  // A failed request (weak Wi-Fi) is a plain Error, so AuthContext keeps an
  // account that is already loaded; only a missing row is a refusal.
  if (error) throw new Error(`${LOAD_FAILED_MESSAGE} (${error.message})`);
  if (!data) throw new SignInRefusedError(LOAD_FAILED_MESSAGE);
  let row = data;

  if (testAccount && !row.onboarded) {
    row = await autoOnboardTestAccount(row);
  }

  // A completed mobile profile must survive signing in from another role's page.
  // A role change needs the app's explicit preview/confirmation flow.
  if (!row.onboarded && requested && row.role !== storedRole(requested)) {
    const { data: updated, error: updateError } = await client.from('profiles')
      .update({ role: storedRole(requested) }).eq('id', user.id).select('*').single();
    if (updateError || !updated) throw new SignInRefusedError(LOAD_FAILED_MESSAGE);
    row = updated;
    if (row.role !== storedRole(requested)) throw refused(requested);
  }
  const profile = profileFromRow(row);
  const { data: checkins, error: checkinError } = await client.rpc('my_summit_checkin');
  if (!checkinError && checkins?.[0]?.present) profile.checked_in_at = checkins[0].checked_in_at;
  return profile;
}

/**
 * Demo mode and the local expert sign-in are gone (the shared backend has
 * real test accounts instead). This drops what they left in a browser.
 */
function clearLegacyLocalSession(): void {
  for (const key of ['bypass_session', 'bypass_profile', 'bypass_registration']) {
    localStorage.removeItem(key);
  }
}
clearLegacyLocalSession();

/** Profile writes need a real Supabase session. */
async function requireRealSession() {
  const { data: { session } } = await requireSupabase().auth.getSession();
  if (!session) throw new Error('Not signed in.');
  return session;
}

/**
 * Finishes Google's own sign-in button: Supabase checks the Google ID token
 * (its audience must be in the Google provider's Client IDs, and its nonce
 * must hash from `rawNonce`). Same check as the app's native Google sign-in,
 * so it's the same account. No page leaves the site.
 */
export async function signInWithGoogleIdToken(
  idToken: string,
  rawNonce: string,
  roleName: string,
): Promise<void> {
  // A new account moves to this role (see getCurrentProfile).
  savePendingRole(roleName);
  const { error } = await requireSupabase().auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
    nonce: rawNonce,
  });
  if (error) {
    localStorage.removeItem(PENDING_ROLE_KEY);
    throw new Error(`Google sign-in didn't finish (${error.message}). Try again, or use your email.`);
  }
}

/**
 * The older redirect sign-in (website → Supabase → Google → back). Used only
 * when Google's button script can't load; Google's page then names the
 * Supabase project URL instead of this site.
 */
export async function signInWithGoogle(roleName: string): Promise<void> {
  // On return the account moves to this role if it is new
  // (see getCurrentProfile).
  savePendingRole(roleName);
  const { error } = await requireSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + '/home',
    },
  });
  if (error) throw error;
}

/** Supabase's name for the LinkedIn (OpenID Connect) provider. */
const LINKEDIN = 'linkedin_oidc';

/**
 * Continue with LinkedIn (website → Supabase → LinkedIn → back to /home).
 * LinkedIn gives the name, email and photo. Supabase joins it to an existing
 * account with the same verified email, so Google one day and LinkedIn the
 * next reach the same account.
 */
export async function signInWithLinkedIn(roleName: string): Promise<void> {
  savePendingRole(roleName);
  const { error } = await requireSupabase().auth.signInWithOAuth({
    provider: LINKEDIN,
    options: { redirectTo: window.location.origin + '/home' },
  });
  if (error) {
    localStorage.removeItem(PENDING_ROLE_KEY);
    throw error;
  }
}

/**
 * Connects LinkedIn to the signed-in account (for someone who signed up with
 * Google or an emailed code), then comes back to `returnPath`. Needs "Allow
 * manual linking" on in Supabase.
 */
export async function connectLinkedIn(returnPath: string): Promise<void> {
  const { error } = await requireSupabase().auth.linkIdentity({
    provider: LINKEDIN,
    options: { redirectTo: window.location.origin + returnPath },
  });
  if (error) throw new Error(`Couldn't connect LinkedIn (${error.message}). Try again.`);
}

/** What LinkedIn shared, if this account has LinkedIn connected. */
export interface LinkedInDetails {
  name: string | null;
  photoUrl: string | null;
}

export function linkedInDetails(user: User | null | undefined): LinkedInDetails | null {
  const identity = user?.identities?.find((i) => i.provider === LINKEDIN);
  if (!identity) return null;
  const d = (identity.identity_data ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const given = [str(d.given_name), str(d.family_name)].filter(Boolean).join(' ');
  return {
    name: str(d.name) ?? str(d.full_name) ?? (given || null),
    photoUrl: str(d.picture) ?? str(d.avatar_url),
  };
}

/**
 * Copies the LinkedIn photo into expert_photos and returns its URL there.
 * LinkedIn's photo links expire, so the Summit keeps its own copy.
 */
export async function importLinkedInPhoto(url: string): Promise<string> {
  let blob: Blob;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    blob = await res.blob();
  } catch {
    throw new Error("Couldn't get your LinkedIn photo. Upload one instead.");
  }
  const type = EXPERT_PHOTO_TYPES.includes(blob.type) ? blob.type : 'image/jpeg';
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  return uploadExpertPhoto(new File([blob], `linkedin.${ext}`, { type }));
}

/**
 * A failed Google or LinkedIn sign-in comes back with `error_description` in the query or
 * hash (for example a provider misconfiguration). Returns a message for the
 * roles page and removes the error from the address bar, so it isn't silently
 * dropped. Null when the URL has no error.
 */
export function takeOAuthError(): string | null {
  if (typeof window === 'undefined') return null;
  const { search, hash, pathname } = window.location;
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const raw = query.get('error_description') ?? fragment.get('error_description')
    ?? query.get('error') ?? fragment.get('error');
  if (!raw) return null;
  for (const key of ['error', 'error_code', 'error_description', 'sb']) query.delete(key);
  const rest = query.toString();
  window.history.replaceState(window.history.state, '', pathname + (rest ? `?${rest}` : ''));
  localStorage.removeItem(PENDING_ROLE_KEY);
  const reason = raw.replace(/\+/g, ' ');
  // Connect LinkedIn, with a LinkedIn account already on another Summit account.
  if (/already (linked|exists)/i.test(reason)) {
    return 'That LinkedIn account is already used by another Summit account. Sign in with LinkedIn to reach that account instead.';
  }
  // The reason comes from the address bar, which anyone can write in a link, so it is
  // logged for debugging but never shown inside the site's own message.
  console.warn('Sign-in error from the provider:', reason.slice(0, 300));
  return "Sign-in didn't finish. Try again, or use your email.";
}

/** Thrown by sendSignInCode when Sign in is used with an email that has no account. */
export class NoAccountError extends Error {
  constructor() {
    super("There's no account with that email yet. Sign up to create one.");
    this.name = 'NoAccountError';
  }
}

/**
 * Emails a sign-in code. Sign up (and Organizer sign in, for an admin's first
 * visit) creates the account if it's new; Sign in only reaches accounts that
 * already exist and throws NoAccountError otherwise.
 */
export async function sendSignInCode(
  email: string,
  roleName: string,
  { createAccount = true }: { createAccount?: boolean } = {},
): Promise<void> {
  savePendingRole(roleName);
  const { error } = await requireSupabase().auth.signInWithOtp({
    email, options: { shouldCreateUser: createAccount },
  });
  if (error) {
    // Supabase's answer when shouldCreateUser is false and the email is new.
    const code = (error as { code?: string }).code;
    if (!createAccount && (code === 'otp_disabled' || /signups not allowed/i.test(error.message))) {
      localStorage.removeItem(PENDING_ROLE_KEY);
      throw new NoAccountError();
    }
    throw error;
  }
}

export async function verifySignInCode(email: string, token: string): Promise<void> {
  const { error } = await requireSupabase().auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Test accounts (the shared dev-login function, same flow as the app)
// ---------------------------------------------------------------------------

const TEST_ACCOUNT_KEY = 'test_account_sign_in';
const TEST_SIGN_IN_UNREACHABLE = 'Could not reach the test sign-in. Try again.';
let testAccountNotice: string | null = null;

function markTestAccountSignIn(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(TEST_ACCOUNT_KEY, '1');
    else sessionStorage.removeItem(TEST_ACCOUNT_KEY);
  } catch {
    // Storage blocked: the account still signs in, it just gets the role picker.
  }
}

function takeTestAccountSignIn(): boolean {
  try {
    const on = sessionStorage.getItem(TEST_ACCOUNT_KEY) === '1';
    sessionStorage.removeItem(TEST_ACCOUNT_KEY);
    return on;
  } catch {
    return false;
  }
}

/** The one-time "you were given the X role" note, read once after sign-in. */
export function takeTestAccountNotice(): string | null {
  const notice = testAccountNotice;
  testAccountNotice = null;
  return notice;
}

/**
 * True when this email is a test account, so the page asks for the shared
 * password instead of sending a code. Always false when isDevLoginEnabled is
 * on; any failure means a normal code.
 */
export async function isTestAccount(email: string): Promise<boolean> {
  if (!isDevLoginEnabled || !supabase) return false;
  try {
    const { data, error } = await supabase.functions.invoke('dev-login', {
      body: { email: email.trim().toLowerCase(), check: true },
    });
    return !error && data?.test === true;
  } catch {
    return false;
  }
}

// After this many wrong test-account passwords in a row, this browser stops
// asking for a while. It slows down someone guessing at the password box; it
// can't stop a script calling dev-login directly, which only the function can.
export const TEST_SIGN_IN_MAX_FAILURES = 5;
export const TEST_SIGN_IN_LOCK_MS = 15 * 60 * 1000;
const TEST_SIGN_IN_FAILURES_KEY = 'test_sign_in_failures';
// Used when the browser blocks storage, so the lockout still holds for this tab.
let failuresInMemory: { count: number; until?: number } = { count: 0 };

function readFailures(): { count: number; until?: number } {
  try {
    const raw = localStorage.getItem(TEST_SIGN_IN_FAILURES_KEY);
    if (raw == null) return { count: 0 };
    const parsed = JSON.parse(raw) as { count?: unknown; until?: unknown };
    return {
      count: typeof parsed.count === 'number' ? parsed.count : 0,
      until: typeof parsed.until === 'number' ? parsed.until : undefined,
    };
  } catch {
    return failuresInMemory;
  }
}

function writeFailures(value: { count: number; until?: number } | null): void {
  failuresInMemory = value ?? { count: 0 };
  try {
    if (value == null) localStorage.removeItem(TEST_SIGN_IN_FAILURES_KEY);
    else localStorage.setItem(TEST_SIGN_IN_FAILURES_KEY, JSON.stringify(value));
  } catch {
    // Storage blocked: the in-memory copy above still counts.
  }
}

/** When this browser may try a test-account password again, or null if it may now. */
export function testSignInLockedUntil(now: number = Date.now()): number | null {
  const { until } = readFailures();
  return until != null && until > now ? until : null;
}

function lockedMessage(until: number, now: number): string {
  const minutes = Math.max(1, Math.ceil((until - now) / 60000));
  return `Too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
}

/** Signs a test account in with the shared password. The password is never stored. */
export async function signInWithTestAccount(email: string, password: string): Promise<void> {
  if (!isDevLoginEnabled) throw new Error('Test accounts are off in this build.');
  const now = Date.now();
  const lockedUntil = testSignInLockedUntil(now);
  if (lockedUntil != null) throw new Error(lockedMessage(lockedUntil, now));
  const client = requireSupabase();
  const e = email.trim().toLowerCase();
  let data: { otp?: string; type?: string } | null = null;
  try {
    const res = await client.functions.invoke('dev-login', { body: { email: e, password } });
    if (res.error) {
      const status = (res.error as { context?: { status?: number } }).context?.status;
      if (status === 401) {
        const count = readFailures().count + 1;
        if (count >= TEST_SIGN_IN_MAX_FAILURES) {
          const until = Date.now() + TEST_SIGN_IN_LOCK_MS;
          writeFailures({ count: 0, until });
          throw new Error(lockedMessage(until, Date.now()));
        }
        writeFailures({ count });
      }
      throw new Error(
        status === 401 ? 'Wrong email or password.'
          : status === 429 ? 'Too many wrong passwords. Try again later.'
          : status === 403 || status === 404 ? 'Test accounts are turned off on this server.'
            : TEST_SIGN_IN_UNREACHABLE,
      );
    }
    writeFailures(null);
    data = res.data;
  } catch (err) {
    throw err instanceof Error && err.message !== '' ? err : new Error(TEST_SIGN_IN_UNREACHABLE);
  }
  const otp = data?.otp;
  if (!otp) throw new Error(TEST_SIGN_IN_UNREACHABLE);

  localStorage.removeItem(PENDING_ROLE_KEY);
  // Set before the session lands: the profile load reads it to skip the picker.
  markTestAccountSignIn(true);
  const { error } = await client.auth.verifyOtp({
    email: e, token: otp, type: data?.type === 'magiclink' ? 'magiclink' : 'email',
  });
  if (error) {
    markTestAccountSignIn(false);
    throw error;
  }
}

export async function isAllowlisted(email: string, role: 'admin' | 'volunteer'): Promise<boolean> {
  const { data, error } = await requireSupabase().from('role_allowlist').select('email')
    .eq('email', email.toLowerCase()).eq('role', role).maybeSingle();
  if (error) throw error;
  return data != null;
}

/** Open roles aren't on any sheet, so test accounts are named by role. */
function inferOpenTestRole(email: string): string {
  const local = email.split('@')[0].toLowerCase();
  if (local.includes('expert')) return 'expert';
  if (local.includes('spectator') || local.includes('parent')) return 'parentSpectator';
  return 'participant';
}

/**
 * Port of the app's _autoOnboardTestAccount: admin if allowlisted, else
 * volunteer if allowlisted, else inferred from the email. The server trigger
 * still decides; the re-read shows what it kept.
 */
async function autoOnboardTestAccount(row: Record<string, any>): Promise<Record<string, any>> {
  const email: string = row.email ?? '';
  let role: string;
  try {
    role = (await isAllowlisted(email, 'admin')) ? 'admin'
      : (await isAllowlisted(email, 'volunteer')) ? 'volunteer'
        : inferOpenTestRole(email);
  } catch {
    role = inferOpenTestRole(email);
  }
  const { data: updated, error } = await requireSupabase().from('profiles').update({
    full_name: row.full_name || email.split('@')[0],
    role,
    onboarded: true,
    updated_at: new Date().toISOString(),
  }).eq('id', row.id).select('*').single();
  if (error || !updated) throw new SignInRefusedError(LOAD_FAILED_MESSAGE);

  const shown = profileFromRow(updated);
  const roleLabel = roleByName(shown.role)?.label ?? shown.role;
  const subtype = shown.volunteer_subtype ? VOLUNTEER_SUBTYPE_LABELS[shown.volunteer_subtype] : undefined;
  testAccountNotice = `Testing account: you were given the ${subtype ? `${roleLabel} · ${subtype}` : roleLabel} role automatically, so there is no role picker.`;
  return updated;
}

export interface SaveProfileInput {
  name: string;
  phone?: string;
  discipline?: string | null;
  bio?: string;
  org?: string;
  directoryVisible?: boolean;
  emailVisible?: Visibility;
  phoneVisible?: Visibility;
  bioVisible?: Visibility;
  /** Participants' team and project steps. */
  registration?: RegistrationDetails;
}

async function writeProfile(input: Partial<SaveProfileInput>, complete: boolean): Promise<void> {
  const session = await requireRealSession();
  const client = requireSupabase();
  const { data: current, error: readError } = await client.from('profiles').select('*')
    .eq('id', session.user.id).single();
  if (readError || !current) throw new Error(LOAD_FAILED_MESSAGE);
  const details = { ...(current.details ?? {}) };
  if (input.phone !== undefined) details.phone = input.phone;
  if (input.bio !== undefined) details.bio = input.bio;
  if (input.discipline !== undefined) details.discipline = input.discipline;
  if (input.org !== undefined) details.school = input.org;
  if (input.registration) {
    Object.assign(details, registrationColumns(input.registration));
    if (input.registration.grade != null) details.grade = String(input.registration.grade);
  }
  const payload: Record<string, unknown> = { details, updated_at: new Date().toISOString() };
  if (input.name !== undefined) payload.full_name = input.name;
  if (complete) payload.onboarded = true;
  const { data: updated, error } = await client.from('profiles').update(payload)
    .eq('id', session.user.id).select('*').single();
  if (error || !updated) throw error ?? new Error(LOAD_FAILED_MESSAGE);
}

/**
 * Saves the name and the role's sign-up answers into profiles.details the way
 * the app does: other answers already there are kept. `complete` also marks
 * the account onboarded.
 */
export async function saveProfileDetails(
  name: string,
  answers: Record<string, string>,
  complete: boolean,
): Promise<void> {
  const session = await requireRealSession();
  const client = requireSupabase();
  const { data: current, error: readError } = await client.from('profiles').select('details')
    .eq('id', session.user.id).single();
  if (readError || !current) throw new Error(LOAD_FAILED_MESSAGE);
  const details: Record<string, unknown> = { ...(current.details ?? {}) };
  for (const [key, value] of Object.entries(answers)) details[key] = value.trim();
  const payload: Record<string, unknown> = { full_name: name.trim(), details, updated_at: new Date().toISOString() };
  if (complete) payload.onboarded = true;
  const { data, error } = await client.from('profiles').update(payload)
    .eq('id', session.user.id).select('id').single();
  if (error || !data) throw error ?? new Error(LOAD_FAILED_MESSAGE);
}

/**
 * Saves only the expert's LinkedIn choice (details.linkedin_visible and
 * details.linkedin_url), asked when they sign up to serve in a track.
 */
export async function saveExpertLinkedIn(values: Record<string, string>): Promise<void> {
  const session = await requireRealSession();
  const client = requireSupabase();
  const { data: current, error: readError } = await client.from('profiles').select('details')
    .eq('id', session.user.id).single();
  if (readError || !current) throw new Error(LOAD_FAILED_MESSAGE);
  const details: Record<string, unknown> = { ...(current.details ?? {}), ...values };
  const { data, error } = await client.from('profiles').update({ details, updated_at: new Date().toISOString() })
    .eq('id', session.user.id).select('id').single();
  if (error || !data) throw error ?? new Error(LOAD_FAILED_MESSAGE);
}

/**
 * Records that the signed-in account agreed to agreement `version`, with the
 * Code of Conduct's photo permission answer (null for the Guest Expert Policy).
 */
export async function agreeToCodeOfConduct(version: string, photoConsent: boolean | null = null): Promise<void> {
  await requireRealSession();
  const { error } = await requireSupabase().rpc('agree_to_code_of_conduct', {
    p_version: version,
    p_photo_consent: photoConsent,
  });
  if (error) throw error;
}

export async function saveProfile(input: SaveProfileInput): Promise<void> {
  await writeProfile(input, true);
}

/** Prefill existing answers without maintaining a second registration database. */
export async function getRegistration(): Promise<RegistrationDetails | null> {
  if (!supabase) return null;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { data, error } = await supabase.from('profiles').select('details').eq('id', session.user.id).single();
  if (error) throw error;
  return data?.details ? registrationFromRow(data.details as RegistrationRow) : null;
}

/** The signed-in account's expert_status, read fresh ("Check again"). */
export async function fetchExpertStatus(): Promise<string | null> {
  const session = await requireRealSession();
  const { data, error } = await requireSupabase().from('profiles').select('expert_status')
    .eq('id', session.user.id).single();
  if (error) throw error;
  return (data?.expert_status as string | null) ?? null;
}

/**
 * The expert ticked "I have submitted my BeAMentor application"
 * (mark_beamentor_submitted, app repo expert_beamentor.sql). The server also
 * opens the app to them (expert_status = 'approved') until an organizer verifies.
 */
export async function markBeamentorSubmitted(): Promise<void> {
  await requireRealSession();
  const { error } = await requireSupabase().rpc('mark_beamentor_submitted');
  if (error) throw error;
}

const EXPERT_PHOTO_BUCKET = 'expert_photos';
/** What the bucket takes (expert_beamentor.sql in the app repo). */
const EXPERT_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const EXPERT_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
/** The photo shows small, so 1200 px is plenty and keeps it far under 5 MB. */
const EXPERT_PHOTO_MAX_EDGE = 1200;

/**
 * Why a file can't be used, or null when it can. Any image is fine here: the
 * upload shrinks it to a JPEG. Windows gives HEIC files no type, so the name
 * counts too.
 */
export function expertPhotoProblem(file: File): string | null {
  if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) return 'That file is not a photo.';
  return null;
}

/**
 * Uploads the expert's photo to expert_photos/<user id>/ and returns its public
 * URL. The photo is redrawn as a JPEG up to 1200 px first, so a large phone
 * photo or a HEIC one (in browsers that open HEIC) still fits the bucket.
 * Older photos in the folder are removed afterwards. The caller saves the URL
 * as details.photo_url.
 */
export async function uploadExpertPhoto(file: File): Promise<string> {
  const session = await requireRealSession();
  return uploadExpertPhotoTo(file, session.user.id, true);
}

/**
 * An admin's upload into an expert's folder (admin_edit_expert_profile.sql
 * lets admins write any expert_photos folder). The expert's current photo is
 * kept until the edit is saved; then removeOtherExpertPhotos clears the rest.
 */
export async function uploadExpertPhotoFor(file: File, expertId: string): Promise<string> {
  await requireRealSession();
  return uploadExpertPhotoTo(file, expertId, false);
}

/** After an admin saves: every file in the expert's folder but `keepUrl` goes. Best effort. */
export async function removeOtherExpertPhotos(expertId: string, keepUrl: string | null): Promise<void> {
  return removeOtherPhotos(EXPERT_PHOTO_BUCKET, expertId, keepUrl);
}

/** Same, for any photo bucket and folder (also the Team's team_photos). Best effort. */
export async function removeOtherPhotos(bucketName: string, folder: string, keepUrl: string | null): Promise<void> {
  try {
    const bucket = requireSupabase().storage.from(bucketName);
    const { data } = await bucket.list(folder);
    const stale = (data ?? []).map((o) => `${folder}/${o.name}`)
      .filter((path) => !keepUrl?.endsWith(`/${bucketName}/${path}`));
    if (stale.length > 0) await bucket.remove(stale);
  } catch {
    // ignore: an old photo left behind does no harm
  }
}

/**
 * A Team photo (app repo team_accounts.sql): a member's own goes in
 * team_photos/<user id>/, an admin's upload for someone in
 * team_photos/members/<team id>/. Same checks and resizing as expert photos.
 */
export async function uploadTeamPhoto(file: File, folder: string): Promise<string> {
  await requireRealSession();
  return uploadExpertPhotoTo(file, folder, false, TEAM_PHOTO_BUCKET);
}

export const TEAM_PHOTO_BUCKET = 'team_photos';

async function uploadExpertPhotoTo(file: File, folder: string, removeOld: boolean, bucketName = EXPERT_PHOTO_BUCKET): Promise<string> {
  const problem = expertPhotoProblem(file);
  if (problem) throw new Error(problem);
  const small = await shrinkToJpeg(file, EXPERT_PHOTO_MAX_EDGE);
  let body: Blob = file;
  let type = file.type;
  if (small) {
    body = small;
    type = 'image/jpeg';
  } else if (!EXPERT_PHOTO_TYPES.includes(file.type)) {
    throw new Error("This browser can't open that photo. Save it as a JPG or PNG and try again.");
  }
  if (body.size > EXPERT_PHOTO_MAX_BYTES) throw new Error('That photo is over 5 MB. Try a smaller one.');
  const bucket = requireSupabase().storage.from(bucketName);
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  const name = `photo-${Date.now()}.${ext}`;
  const path = `${folder}/${name}`;
  const { error } = await bucket.upload(path, body, { contentType: type, upsert: false });
  if (error) throw new Error("Couldn't upload that photo. Try again.");
  // Best effort: an old photo left behind does no harm.
  if (removeOld) {
    try {
      const { data: old } = await bucket.list(folder);
      const stale = (old ?? []).map((o) => o.name).filter((n) => n !== name);
      if (stale.length > 0) await bucket.remove(stale.map((n) => `${folder}/${n}`));
    } catch {
      // ignore
    }
  }
  return bucket.getPublicUrl(path).data.publicUrl;
}

/** Clears the one-time "expert request wasn't approved" note, as the app does. */
export async function acknowledgeExpertDecline(): Promise<void> {
  const { error } = await requireSupabase().rpc('acknowledge_expert_decline');
  if (error) throw error;
}

export function needsProfileSetup(profile: Profile | null): boolean {
  if (profile == null) return true;
  return profile.profile_setup_complete !== true;
}

export async function updateProfileSettings(input: Partial<SaveProfileInput>): Promise<void> {
  await writeProfile(input, false);
}

/**
 * Sign in (not sign up) only reaches accounts that finished sign-up. Google
 * creates an account on first use, so after a sign-in this says whether the
 * account still needs sign-up, and its email for the message.
 */
export async function signedInAccountNeedsSignUp(): Promise<{ needsSignUp: boolean; email: string }> {
  const { data: { session } } = await requireSupabase().auth.getSession();
  if (!session) return { needsSignUp: true, email: '' };
  const profile = await getCurrentProfile(session.user);
  return { needsSignUp: needsProfileSetup(profile), email: session.user.email ?? '' };
}

/**
 * Deletes the signed-in account for good (`delete_my_account`, scripts/delete_my_account.sql),
 * then clears the local session. Throws a readable message when it can't.
 */
export async function deleteMyAccount(): Promise<void> {
  await requireRealSession();
  const { error } = await requireSupabase().rpc('delete_my_account');
  if (error) {
    // PGRST202 / 42883: the function isn't on the backend yet.
    if (error.code === 'PGRST202' || error.code === '42883') {
      throw new Error("Deleting accounts isn't turned on yet. Contact the Summit team to delete your account.");
    }
    throw new Error("Couldn't delete your account. Nothing was changed. Try again, or contact the Summit team.");
  }
  await signOut();
}

export async function signOut(): Promise<void> {
  localStorage.removeItem(PENDING_ROLE_KEY);
  // With no client configured there is nothing else to clear.
  await supabase?.auth.signOut();
}

function settingsFromProfile(profile: Profile | null | undefined): ProfileSettings {
  return {
    org:
      (profile?.org as string | undefined)?.trim() ||
      DEFAULT_PROFILE_SETTINGS.org,
    directoryVisible:
      profile?.directory_visible !== false,
    emailVisible:
      (profile?.email_visible as Visibility | undefined) ??
      DEFAULT_PROFILE_SETTINGS.emailVisible,
    phoneVisible:
      (profile?.phone_visible as Visibility | undefined) ??
      DEFAULT_PROFILE_SETTINGS.phoneVisible,
    bioVisible:
      (profile?.bio_visible as Visibility | undefined) ??
      DEFAULT_PROFILE_SETTINGS.bioVisible,
  };
}

export function getProfileSettings(
  profile: Profile | null | undefined,
): ProfileSettings {
  return settingsFromProfile(profile);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function profileToPerson(profile: Profile): Person {
  const settings = getProfileSettings(profile);
  const roleName = (profile.role as string | undefined) ?? 'participant';
  const name = (profile.name as string | undefined) ?? 'Summit User';
  const email = (profile.email as string | undefined) ?? '';
  const phone = (profile.phone as string | undefined) ?? '';
  const bio = (profile.bio as string | undefined) ?? '';

  return {
    id: (profile.id as string | undefined) ?? email,
    name,
    role: roleName,
    org: settings.org,
    email,
    phone,
    initials: getInitials(name),
    bio,
    emailVisible: settings.emailVisible,
    phoneVisible: settings.phoneVisible,
    bioVisible: settings.bioVisible,
    status: 'validated' as PersonStatus,
  };
}
