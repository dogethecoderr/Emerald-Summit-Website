// Shared mobile catalog, exposed through the existing website model lists.
import { useSyncExternalStore } from 'react';
import { supabase } from '../lib/supabase';
import { disciplineByName, replaceDisciplines, USER_DISCIPLINES, type DisciplineRow } from '../models/disciplines';
import { MOCK_SESSIONS, type Session } from '../models/sessions';
import { dayBlockFromRow, replaceDayBlocks, type DayBlockRow } from '../models/dayBlocks';
import {
  TRACKS,
  UNIVERSE_TRACKS,
  slugify,
  type TrackInfo,
} from '../models/tracks';
import type { Profile } from './auth';
import { DEFAULT_MAX_TEAM_SIZE, parsePageBlocks, parseQuestions } from '../models/registration';

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

let version = 0;
let source: 'bundle' | 'database' = 'bundle';
const listeners = new Set<() => void>();

function changed() {
  version++;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders the caller whenever tracks or sessions change. */
export function useSummitContent(): number {
  return useSyncExternalStore(subscribe, () => version);
}

/** Where the lists came from: the bundled sample data or the database. */
export function contentSource(): 'bundle' | 'database' {
  return source;
}

function replaceTracks(next: TrackInfo[]) {
  TRACKS.splice(0, TRACKS.length, ...next);
  for (const key of Object.keys(UNIVERSE_TRACKS)) delete UNIVERSE_TRACKS[key];
  for (const t of next) (UNIVERSE_TRACKS[t.verse] ??= []).push(t.name);
}

function replaceSessions(next: Session[]) {
  MOCK_SESSIONS.splice(0, MOCK_SESSIONS.length, ...next);
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------


interface SessionRow {
  id: string;
  discipline_id: string;
  title: string;
  expert_name: string;
  start_time: string;
  end_time: string;
  room: string;
  room_id?: string | null;
  description: string;
  capacity: number;
  enrolled: number;
  discipline_name?: string | null;
  participant_questions?: unknown;
  max_team_size?: number | null;
  project_prompt?: string | null;
  participant_deadline?: string | null;
  allow_eighth_graders?: boolean | null;
  ask_participant_questions?: boolean | null;
  ask_project_name?: boolean | null;
  spectate_only?: boolean | null;
  team_exhibit?: boolean | null;
  page_blocks?: unknown;
  hero_image_url?: string | null;
}

/**
 * Whether the shared sessions have the allow_eighth_graders column yet
 * (eighth_grade_participation.sql in the app repo). Until then the editor
 * can't save the box, and 8th graders are kept to spectating.
 */
let eighthGradeColumn = false;
export function hasEighthGradeColumn(): boolean {
  return eighthGradeColumn;
}

/**
 * Whether the shared sessions have the ask_participant_questions and
 * ask_project_name columns yet (participant_question_switches.sql in the app
 * repo). Until then the editor can't save the switches and every track asks.
 */
let questionSwitchColumns = false;
export function hasQuestionSwitchColumns(): boolean {
  return questionSwitchColumns;
}

/**
 * Whether the shared sessions have the spectate_only column yet
 * (spectate_only_tracks.sql in the app repo). Until then the editor can't
 * save the "Spectate only" switch and every track takes participants.
 */
let spectateOnlyColumn = false;
export function hasSpectateOnlyColumn(): boolean {
  return spectateOnlyColumn;
}

export function usesSharedBackend(): boolean {
  return supabase !== null;
}

export function toMinutes(time: string | null | undefined): number {
  const match = /^(\d{1,2}):(\d{2})(?:[:.]\d+)?(?:\s*([AP]M))?$/i.exec((time ?? '').trim());
  if (!match) return NaN;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59 || (match[3] ? hour < 1 || hour > 12 : hour > 23)) return NaN;
  if (match[3]) hour = hour % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
  return hour * 60 + minute;
}

function clockTime(minutes: number): string {
  if (!Number.isFinite(minutes)) return '';
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** "9:30 AM", or '' without a time. */
export function displayTime(time: string): string {
  const minutes = toMinutes(time);
  // A track with no time yet shows as TBD (the lists' empty-time fallback), never "NaN:NaN AM".
  if (!Number.isFinite(minutes)) return '';
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

const sessionFromRow = (r: SessionRow): Session => ({
  id: r.id,
  track: r.discipline_id,
  trackName: r.title,
  title: r.title,
  // The app dropped the free-text expert line; the page lists approved
  // experts who registered (session_experts) instead.
  speaker: '',
  time: displayTime(r.start_time),
  duration: `${Math.max(0, toMinutes(r.end_time) - toMinutes(r.start_time)) || 0} min`,
  // Lists show "Room TBD" for a track without a room (see sessionPlace).
  location: r.room ?? '',
  room: r.room ?? '',
  description: r.description,
  capacity: r.capacity,
  enrolled: r.enrolled,
  // The shared backend counts participants, spectators, and experts against
  // one capacity. It has no separate expert/spectator/volunteer seat quotas.
  expertCapacity: r.capacity,
  expertsEnrolled: r.enrolled,
  spectatorCap: r.capacity,
  spectators: r.enrolled,
  volunteerCapacity: 0,
  volunteersEnrolled: 0,
  disciplineName: r.discipline_name ?? undefined,
  start: clockTime(toMinutes(r.start_time)),
  end: clockTime(toMinutes(r.end_time)),
  questions: parseQuestions(r.participant_questions),
  maxTeamSize: typeof r.max_team_size === 'number' ? r.max_team_size : DEFAULT_MAX_TEAM_SIZE,
  customProjectPrompt: r.project_prompt?.trim() || null,
  participantDeadline: r.participant_deadline ?? null,
  allowEighthGraders: r.allow_eighth_graders === true,
  askQuestions: r.ask_participant_questions !== false,
  askProjectName: r.ask_project_name !== false,
  spectateOnly: r.spectate_only === true,
  teamExhibit: r.team_exhibit === true,
  pageBlocks: parsePageBlocks(r.page_blocks),
  heroImageUrl: r.hero_image_url?.trim() || null,
  roomId: r.room_id ?? null,
});

/** Read the same disciplines and session view as the mobile app. */
let loadSeq = 0;
/** The last read failed and there are no tracks to show. */
let failed = false;
export const contentFailed = () => failed;
/** Seconds until each next try while there is nothing to show. */
const RETRY_S = [2, 6, 15, 30, 60];
let retries = 0;
let retryTimer = 0;
if (typeof window !== 'undefined') window.addEventListener('online', () => {
  if (failed) void loadSummitContent();
});

export async function loadSummitContent(): Promise<void> {
  if (!supabase) return;
  const seq = ++loadSeq;
  if (source === 'bundle') {
    replaceTracks([]);
    replaceSessions([]);
    replaceDayBlocks([]);
    source = 'database';
    changed();
  }
  const [disciplines, sessions, dayBlocks] = await Promise.all([
    supabase.from('disciplines').select('*').order('sort_order', { ascending: true }),
    supabase.from('sessions_with_counts').select('*').order('start_time', { ascending: true }),
    supabase.from('summit_day_blocks').select('*').order('start_time', { ascending: true }),
  ]);
  if (seq !== loadSeq) return; // a newer load started; its answer wins
  // On its own: the day's shared parts and the tracks never hold each other up.
  // A failed read keeps the parts already loaded.
  if (dayBlocks.error) console.warn('Could not load the Summit day.', dayBlocks.error);
  else {
    replaceDayBlocks(((dayBlocks.data ?? []) as DayBlockRow[]).map(dayBlockFromRow));
    changed();
  }
  if (disciplines.error || sessions.error) {
    console.warn('Could not load Summit tracks.', disciplines.error ?? sessions.error);
    // A failed reload keeps the tracks already loaded from the database: wiping
    // them left a track page as a skeleton forever after one network blip.
    // A configured shared backend still never presents sample seats as live data.
    if (MOCK_SESSIONS.length > 0) return;
    failed = true;
    if (retries < RETRY_S.length) {
      window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => void loadSummitContent(), RETRY_S[retries++] * 1000);
    }
    replaceTracks([]);
    replaceSessions([]);
    source = 'database';
    changed();
    return;
  }
  failed = false;
  retries = 0;
  window.clearTimeout(retryTimer);
  const rows = (sessions.data ?? []) as SessionRow[];
  if (rows.length > 0) {
    eighthGradeColumn = 'allow_eighth_graders' in rows[0];
    questionSwitchColumns = 'ask_participant_questions' in rows[0] && 'ask_project_name' in rows[0];
    spectateOnlyColumn = 'spectate_only' in rows[0];
  }
  const disciplineRows = (disciplines.data ?? []) as DisciplineRow[];
  replaceDisciplines(disciplineRows);
  const names = new Set(disciplineRows.map((d) => d.id));
  const mapped = rows.filter((r) => names.has(r.discipline_id)).map(sessionFromRow);
  const tracks = new Map<string, TrackInfo>();
  for (const session of mapped) {
    const name = session.trackName!;
    const key = `${session.track}:${name}`;
    if (!tracks.has(key)) tracks.set(key, {
      verse: session.track,
      name,
      slug: slugify(name),
      about: session.description,
      ideas: [],
      formats: [],
    });
  }
  replaceTracks([...tracks.values()]);
  replaceSessions(mapped);
  source = 'database';
  changed();
}

// ---------------------------------------------------------------------------
// Permission
// ---------------------------------------------------------------------------

/**
 * Mirrors public.can_edit_verse: admins edit everything; volunteers and
 * ambassadors with can_edit_sessions edit their sheet's verses ('*' = all),
 * never keynotes. The database enforces it; this only decides what to show.
 */
export function canEditVerse(profile: Profile | null | undefined, verse: string): boolean {
  if (!profile) return false;
  if (profile.role === 'admin') return true;
  if (profile.role !== 'volunteer' && profile.role !== 'ambassador') return false;
  if (!profile.can_edit_sessions || verse === 'keynote') return false;
  const scope = profile.managed_disciplines ?? [];
  return scope.includes('*') || scope.includes(verse);
}

// ---------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------

/** Where an edit went: the database, or only this browser (no backend configured). */
export type SaveResult = 'saved' | 'local';

/** With no backend configured (tests, offline work) edits stay in this browser. */
function isLocalOnly(): boolean {
  return !supabase;
}

function check<T extends { error: { message: string; code?: string } | null }>(res: T): T {
  if (res.error) {
    // 42501: an insert RLS refused. PGRST116: an update or delete RLS hid
    // the row from, so nothing matched.
    if (res.error.code === '42501' || res.error.code === 'PGRST116') {
      throw new Error("You don't have permission to edit this discipline.");
    }
    throw new Error(res.error.message);
  }
  return res;
}

export type SessionInput = Omit<
  Session,
  'id' | 'enrolled' | 'expertsEnrolled' | 'spectators' | 'volunteersEnrolled'
>;

function sessionColumns(s: SessionInput) {
  const start = toMinutes(s.time);
  const durationMatch = /^(\d+)\s*(?:min(?:utes?)?)?$/i.exec(s.duration.trim());
  const duration = durationMatch ? Number(durationMatch[1]) : 0;
  if (!Number.isFinite(start) || duration <= 0 || start + duration >= 24 * 60) {
    throw new Error('Use a valid start time and a positive length in minutes.');
  }
  if (!Number.isInteger(s.capacity) || s.capacity <= 0) {
    throw new Error('Capacity must be a positive number.');
  }
  // Room fields stay out while rooms are locked, matching the mobile editor.
  return {
    discipline_id: s.track,
    title: s.title.trim(),
    expert_name: s.speaker.trim(),
    start_time: clockTime(start),
    end_time: clockTime(start + duration),
    description: s.description.trim(),
    capacity: s.capacity,
  };
}

const newSessionId = () => crypto.randomUUID();

/** Creates a session, or updates the one with `id`. */
export async function saveSession(input: SessionInput, id?: string): Promise<SaveResult> {
  const sessionId = id ?? newSessionId();
  if (isLocalOnly()) {
    const existing = MOCK_SESSIONS.find((s) => s.id === sessionId);
    const next: Session = {
      enrolled: 0,
      expertsEnrolled: 0,
      spectators: 0,
      volunteersEnrolled: 0,
      ...existing,
      ...input,
      trackName: input.trackName || undefined,
      id: sessionId,
    };
    replaceSessions(
      existing
        ? MOCK_SESSIONS.map((s) => (s.id === sessionId ? next : s))
        : [...MOCK_SESSIONS, next],
    );
    changed();
    return 'local';
  }
  const table = supabase!.from('sessions');
  check(
    id
      ? await table.update(sessionColumns(input)).eq('id', id).select('id').single()
      : await table.insert({ id: sessionId, ...sessionColumns(input) }).select('id').single(),
  );
  await loadSummitContent();
  return 'saved';
}

export async function deleteSession(id: string): Promise<SaveResult> {
  if (isLocalOnly()) {
    replaceSessions(MOCK_SESSIONS.filter((s) => s.id !== id));
    changed();
    return 'local';
  }
  check(await supabase!.from('sessions').delete().eq('id', id).select('id').single());
  await loadSummitContent();
  return 'saved';
}

export type TrackInput = Omit<TrackInfo, 'slug'>;

/**
 * Creates a track, or updates the one named `originalName` in that verse.
 * Renaming carries the track's sessions along (on update cascade).
 */
export async function saveTrack(input: TrackInput, originalName?: string): Promise<SaveResult> {
  const name = input.name.trim();
  const clash = TRACKS.some(
    (t) => t.verse === input.verse && t.name === name && t.name !== originalName,
  );
  if (clash) {
    const verse = disciplineByName(input.verse)?.label ?? input.verse;
    throw new Error(`${verse} already has a track called ${name}.`);
  }
  const cleaned: TrackInfo = {
    ...input,
    name,
    slug: slugify(name),
    about: input.about.trim(),
    ideas: input.ideas.map((i) => i.trim()).filter(Boolean),
  };

  if (isLocalOnly()) {
    replaceTracks(
      originalName
        ? TRACKS.map((t) => (t.verse === input.verse && t.name === originalName ? cleaned : t))
        : [...TRACKS, cleaned],
    );
    if (originalName && originalName !== name) {
      replaceSessions(
        MOCK_SESSIONS.map((s) =>
          s.track === input.verse && s.trackName === originalName ? { ...s, trackName: name } : s,
        ),
      );
    }
    changed();
    return 'local';
  }

  throw new Error('Edit this track from its discipline page instead.');
}

/** Deletes a track. One that still has sessions can't be deleted. */
export async function deleteTrack(verse: string, name: string): Promise<SaveResult> {
  if (MOCK_SESSIONS.some((s) => s.track === verse && s.trackName === name)) {
    throw new Error('Move or delete this track\'s sessions first.');
  }
  if (isLocalOnly()) {
    replaceTracks(TRACKS.filter((t) => !(t.verse === verse && t.name === name)));
    changed();
    return 'local';
  }
  throw new Error('Delete this track from its discipline page instead.');
}

// ---------------------------------------------------------------------------
// The app's session editor fields (session_editor_screen.dart)
// ---------------------------------------------------------------------------

/**
 * The columns the app's editor writes. The expert is left alone; the room is
 * written only when an organizer sets it (room_id, with the room's name kept
 * in `room`, as the app's editor does).
 */
export interface SessionColumns {
  room_id?: string | null;
  room?: string;
  discipline_id: string;
  title: string;
  start_time: string;
  end_time: string;
  capacity: number;
  max_team_size: number;
  participant_deadline: string | null;
  /** Left out until the column exists on the shared backend. */
  allow_eighth_graders?: boolean;
  /** Left out until the columns exist on the shared backend. */
  ask_participant_questions?: boolean;
  ask_project_name?: boolean;
  /** "Spectate only": nobody can participate. Left out until the column exists. */
  spectate_only?: boolean;
  project_prompt: string | null;
  description: string;
  /** The session page's top photo, a public session_photos URL. */
  hero_image_url: string | null;
  page_blocks: { title: string; body: string }[];
  participant_questions: { id: string; prompt: string }[];
}

/** How many registrants would clash if the session ran at start–end. 0 on any error. */
export async function previewTimeConflicts(sessionId: string, start: string, end: string): Promise<number> {
  if (!supabase) return 0;
  const { data, error } = await supabase.rpc('session_time_conflicts', {
    p_session_id: sessionId, p_start: start, p_end: end,
  });
  return error || !Array.isArray(data) ? 0 : data.length;
}

/** Tells the people whose schedule a time change broke. Best-effort. */
export async function notifyTimeConflicts(sessionId: string): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('notify_session_time_conflicts', { p_session_id: sessionId });
}

/** Creates or updates a session with the app's columns, then reloads the catalog. */
export async function saveSessionColumns(columns: SessionColumns, id?: string): Promise<void> {
  if (!supabase) throw new Error('This needs the Summit database.');
  const table = supabase.from('sessions');
  check(
    id
      ? await table.update(columns).eq('id', id).select('id').single()
      : await table.insert({ id: newSessionId(), ...columns }).select('id').single(),
  );
  await loadSummitContent();
}

/**
 * Changes a discipline's description (its tagline), as the app's discipline
 * editor does. Admin-only under RLS; throws if the update is refused.
 */
export async function updateDisciplineTagline(id: string, tagline: string): Promise<void> {
  if (!supabase) throw new Error('This needs the Summit database.');
  const { data, error } = await supabase.from('disciplines').update({ tagline: tagline.trim() }).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error("You don't have permission to change this discipline.");
  await loadSummitContent();
}

/**
 * Adds a discipline as the app's editor does (appState.createDiscipline): last
 * in sort order. Admin-only under RLS; throws on a refusal or a taken id.
 */
export async function createDiscipline(row: { id: string; name: string; tagline: string; icon: string }): Promise<void> {
  if (!supabase) throw new Error('This needs the Summit database.');
  const { error } = await supabase.from('disciplines').insert({ ...row, sort_order: USER_DISCIPLINES.length + 1 });
  if (error) throw error;
  await loadSummitContent();
}
