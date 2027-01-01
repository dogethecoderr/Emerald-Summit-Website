// Organizer and admin calls, through the same RPCs and tables as the mobile
// app (lib/backend/supabase/supabase_repositories.dart). The database decides
// who may do what; each call here fails for anyone it doesn't allow.
import { supabase } from '../lib/supabase';
import { conflictKindFrom, parseStringMap, type ConflictKind, type ParticipationType } from '../models/registration';
import { summitMetricsFrom, type SummitMetrics } from '../models/metrics';
import { expertTracksResultFrom, type ExpertTracksResult } from '../models/expertTracks';
import { normalizeLinkedInUrl } from '../models/expertLinkedIn';
import { expertPhotoUrl } from './sessionRegistration';

function client() {
  if (!supabase) throw new Error('This needs the Summit database.');
  return supabase;
}

async function rpc<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(name, params);
  if (error) throw new Error(error.message);
  return data as T;
}

async function uid(): Promise<string | null> {
  const { data } = await client().auth.getSession();
  return data.session?.user.id ?? null;
}

// ---------------------------------------------------------------------------
// Session roster and attendance
// ---------------------------------------------------------------------------

export interface RosterEntry {
  userId: string;
  name: string;
  email: string;
  attended: boolean;
  type: ParticipationType;
  answers: Record<string, string>;
  /** true team, false solo, null when the project isn't shared yet. */
  isTeam: boolean | null;
  projectName: string | null;
  teamId: string | null;
  teamCode: string | null;
  isTeamOwner: boolean;
  role: string | null;
  details: Record<string, string>;
}

export function rosterEntryFrom(row: Record<string, unknown>): RosterEntry {
  const t = row.participation_type;
  return {
    userId: String(row.user_id),
    name: typeof row.full_name === 'string' ? row.full_name : '',
    email: typeof row.email === 'string' ? row.email : '',
    attended: row.attended === true,
    type: t === 'spectator' || t === 'expert' ? t : 'participant',
    answers: parseStringMap(row.answers),
    isTeam: row.project_mode === 'team' ? true : row.project_mode === 'solo' ? false : null,
    projectName: typeof row.project_name === 'string' ? row.project_name : null,
    teamId: row.team_id == null ? null : String(row.team_id),
    teamCode: typeof row.team_code === 'string' ? row.team_code : null,
    isTeamOwner: row.is_team_owner === true,
    role: typeof row.role === 'string' ? row.role : null,
    details: parseStringMap(row.details),
  };
}

export async function fetchSessionRoster(sessionId: string): Promise<RosterEntry[]> {
  const rows = await rpc<Record<string, unknown>[] | null>('fetch_session_roster', { p_session_id: sessionId });
  return (rows ?? []).map(rosterEntryFrom);
}

export async function markSessionAttendance(sessionId: string, userId: string, attended: boolean): Promise<void> {
  await rpc('mark_session_attendance', { p_session_id: sessionId, p_user_id: userId, p_attended: attended });
}

// ---------------------------------------------------------------------------
// Volunteers on a session
// ---------------------------------------------------------------------------

export interface VolunteerRef {
  id: string;
  name: string;
  email: string;
  subtype: string | null;
  phone: string | null;
  role: string | null;
}

export function volunteerFrom(row: Record<string, unknown>): VolunteerRef {
  return {
    id: String(row.id ?? row.user_id),
    name: typeof row.full_name === 'string' ? row.full_name : '',
    email: typeof row.email === 'string' ? row.email : '',
    subtype: typeof row.subtype === 'string' ? row.subtype : null,
    phone: typeof row.phone === 'string' ? row.phone : null,
    role: typeof row.role === 'string' ? row.role : null,
  };
}

export async function fetchSessionVolunteers(sessionId: string): Promise<VolunteerRef[]> {
  const rows = await rpc<Record<string, unknown>[] | null>('fetch_session_volunteers', { p_session_id: sessionId });
  return (rows ?? []).map(volunteerFrom);
}

/** Admin only: every volunteer, for the assign picker. */
export async function fetchVolunteers(): Promise<VolunteerRef[]> {
  const rows = await rpc<Record<string, unknown>[] | null>('fetch_volunteers');
  return (rows ?? []).map(volunteerFrom);
}

export type AssignResult =
  | { outcome: 'assigned' }
  | { outcome: 'conflict'; conflictingTitle: string | null; conflictKind: ConflictKind };

/** Admin only. Refuses a volunteer with an overlapping session or a sign-up for this one. */
export async function assignVolunteer(sessionId: string, userId: string): Promise<AssignResult> {
  const row = await rpc<Record<string, unknown> | null>('assign_volunteer_to_session', {
    p_session_id: sessionId,
    p_user_id: userId,
    p_confirm_registered: false,
  });
  if (row?.outcome === 'conflict' || row?.outcome === 'registered_confirm') {
    return {
      outcome: 'conflict',
      conflictingTitle: typeof row.conflicting_title === 'string' ? row.conflicting_title : null,
      conflictKind: row.outcome === 'registered_confirm' ? 'registered_this' : conflictKindFrom(row.conflict_kind),
    };
  }
  return { outcome: 'assigned' };
}

// ---------------------------------------------------------------------------
// Managing replaces a clash (volunteer_conflict_override.sql). A person does one
// thing at a time, so an admin who assigns them over a clash takes the clashing
// sign-ups and managed sessions off their day.
// ---------------------------------------------------------------------------

export interface ReplacedItem {
  sessionId: string;
  title: string;
  /** registered_this: signed up for this same session; they'll run it instead. */
  kind: 'registered_this' | 'registered' | 'managing';
  participationType: ParticipationType | null;
  teamName: string | null;
  teamOwner: boolean;
  teammates: number;
}

function replacedItemsFrom(raw: unknown): ReplacedItem[] {
  return (Array.isArray(raw) ? raw : []).map((r: Record<string, unknown>) => ({
    sessionId: String(r.session_id),
    title: typeof r.title === 'string' ? r.title : 'a track',
    kind: r.kind === 'registered_this' || r.kind === 'managing' ? r.kind : 'registered',
    participationType: r.participation_type === 'participant' || r.participation_type === 'spectator' || r.participation_type === 'expert'
      ? r.participation_type : null,
    teamName: typeof r.team_name === 'string' && r.team_name ? r.team_name : null,
    teamOwner: r.team_owner === true,
    teammates: typeof r.teammates === 'number' ? r.teammates : 0,
  }));
}

/**
 * Admin only: what assigning this person to manage the session would take off
 * their day. Null when the backend doesn't have it yet, so callers keep the
 * old refusal.
 */
export async function previewManagerAssignment(sessionId: string, userId: string): Promise<ReplacedItem[] | null> {
  try {
    const row = await rpc<Record<string, unknown> | null>('preview_manager_assignment', {
      p_session_id: sessionId,
      p_user_id: userId,
    });
    return replacedItemsFrom(row?.replaces);
  } catch {
    return null;
  }
}

/**
 * Admin only: assign them to manage the session, removing their sign-up for it
 * and anything that overlaps it. Pass your own id to manage it yourself.
 * Returns what was replaced.
 */
export async function assignManagerReplacingConflicts(sessionId: string, userId: string): Promise<ReplacedItem[]> {
  const row = await rpc<Record<string, unknown> | null>('assign_manager_replacing_conflicts', {
    p_session_id: sessionId,
    p_user_id: userId,
  });
  return replacedItemsFrom(row?.replaced);
}

const DOING: Record<ParticipationType, string> = {
  participant: 'participate',
  spectator: 'spectate',
  expert: 'serve as an expert',
};

/** One line of the replace dialog, about someone else ('they') or the admin ('you'). */
export function describeReplacement(item: ReplacedItem, who: 'they' | 'you'): string {
  const they = who === 'they';
  const doing = DOING[item.participationType ?? 'participant'];
  let line: string;
  if (item.kind === 'managing') {
    line = `"${item.title}", which ${they ? 'they manage' : 'you manage'}. ${they ? 'They' : 'You'}'ll stop managing it.`;
  } else if (item.kind === 'registered_this') {
    line = `${they ? 'Their' : 'Your'} sign-up to ${doing} in this track. ${they ? "They'll" : "You'll"} manage it instead.`;
  } else {
    line = `"${item.title}", where ${they ? "they're" : "you're"} signed up to ${doing}.`;
  }
  const team = describeTeamEffect(item, who);
  return team ? `${line} ${team}` : line;
}

/** What leaving a sign-up does to its team, or null when it has none. */
export function describeTeamEffect(item: ReplacedItem, who: 'they' | 'you'): string | null {
  if (!item.teamName) return null;
  const they = who === 'they';
  if (item.teammates === 0) return `${they ? 'Their' : 'Your'} team "${item.teamName}" has no one else, so it's deleted.`;
  if (item.teamOwner) return `${they ? 'They own' : 'You own'} "${item.teamName}"; it passes to the teammate who joined first.`;
  return `${they ? 'Their' : 'Your'} teammates on "${item.teamName}" are told.`;
}

/** Admin only. Also sends the volunteer a personal notice. */
export async function unassignVolunteer(sessionId: string, userId: string): Promise<void> {
  await rpc('unassign_volunteer_from_session', { p_session_id: sessionId, p_user_id: userId });
}

// ---------------------------------------------------------------------------
// Expert approvals (admins)
// ---------------------------------------------------------------------------

export interface ExpertRequest {
  userId: string;
  fullName: string;
  email: string;
  expertise: string | null;
  bio: string | null;
  phone: string | null;
  requestedAt: string | null;
}

/**
 * Experts who finished their profile and are still pending: they have not
 * ticked BeAMentor, which approves them.
 */
export async function fetchExpertRequests(): Promise<ExpertRequest[]> {
  const rows = await rpc<Record<string, unknown>[] | null>('fetch_expert_requests');
  return (rows ?? []).map((r) => ({
    userId: String(r.user_id),
    fullName: typeof r.full_name === 'string' ? r.full_name : '',
    email: typeof r.email === 'string' ? r.email : '',
    expertise: typeof r.expertise === 'string' ? r.expertise : null,
    bio: typeof r.bio === 'string' ? r.bio : null,
    phone: typeof r.phone === 'string' ? r.phone : null,
    requestedAt: typeof r.requested_at === 'string' ? r.requested_at : null,
  }));
}

/** An expert in the app has ticked BeAMentor; an organizer has verified their profile or not yet. */
export type ExpertStage = 'not_verified' | 'verified';

export interface ExpertDashboardRow extends ExpertRequest {
  title: string | null;
  company: string | null;
  photoUrl: string | null;
  linkedInVisible: string | null;
  linkedInUrl: string | null;
  stage: ExpertStage;
  beamentorSubmittedAt: string | null;
  verifiedAt: string | null;
  verifiedByName: string | null;
  /**
   * When an organizer ticked BeAMentor cleared, a check of its own, separate
   * from Verify (app repo expert_beamentor_cleared.sql). Null when not ticked.
   * Undefined before that SQL runs, when the tick cannot be shown or saved.
   */
  clearedAt?: string | null;
  clearedByName?: string | null;
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/**
 * Every expert in the app for the admin dashboard (fetch_expert_dashboard,
 * expert_beamentor.sql). Experts still signing up, who have not ticked
 * BeAMentor, cannot use the app yet and are left out (fetchExpertRequests).
 */
export async function fetchExpertDashboard(): Promise<ExpertDashboardRow[]> {
  const rows = await rpc<Record<string, unknown>[] | null>('fetch_expert_dashboard');
  return (rows ?? []).flatMap((r) => {
    const d = (r.details && typeof r.details === 'object' ? r.details : {}) as Record<string, unknown>;
    const submittedAt = text(r.beamentor_submitted_at);
    const verifiedAt = text(r.beamentor_verified_at);
    if (!submittedAt && !verifiedAt) return [];
    return [{
      userId: String(r.user_id),
      fullName: text(r.full_name) ?? '',
      email: text(r.email) ?? '',
      expertise: text(d.expertise),
      bio: text(d.bio),
      phone: text(d.phone),
      title: text(d.title),
      company: text(d.company),
      // Written by the expert, so only our own photos and real LinkedIn pages.
      photoUrl: expertPhotoUrl(d.photo_url),
      linkedInVisible: text(d.linkedin_visible),
      linkedInUrl: normalizeLinkedInUrl(text(d.linkedin_url) ?? ''),
      requestedAt: text(r.requested_at),
      beamentorSubmittedAt: submittedAt,
      verifiedAt,
      verifiedByName: text(r.verified_by_name),
      ...('beamentor_cleared_at' in r
        ? { clearedAt: text(r.beamentor_cleared_at), clearedByName: text(r.cleared_by_name) }
        : {}),
      stage: verifiedAt ? 'verified' as const : 'not_verified' as const,
    }];
  });
}

/** False when the request was already handled by someone else. */
export async function reviewExpert(userId: string, approve: boolean): Promise<boolean> {
  const res = await rpc<unknown>('review_expert', { p_user_id: userId, p_approve: approve });
  return res !== 'not_pending';
}

/**
 * Ticks or unticks BeAMentor cleared for an expert (set_beamentor_cleared,
 * app repo expert_beamentor_cleared.sql). Only for the organizers: the expert
 * gets no notice and sees no change. False when the account is no longer an expert.
 */
export async function setBeamentorCleared(userId: string, cleared: boolean): Promise<boolean> {
  const res = await rpc<unknown>('set_beamentor_cleared', { p_user_id: userId, p_cleared: cleared });
  return res === 'ok';
}

/** The profile keys an admin can edit on an expert (admin_edit_expert.sql allows only these). */
export const ADMIN_EXPERT_KEYS = [
  'title', 'company', 'expertise', 'bio', 'phone', 'photo_url', 'linkedin_visible', 'linkedin_url',
] as const;

/**
 * An admin edits everything an expert filled in, before (or after) verifying
 * them (app repo admin_edit_expert.sql). Each key given is set; empty removes
 * it. False when the account is no longer an expert.
 */
export async function editExpert(
  userId: string,
  fullName: string,
  details: Partial<Record<(typeof ADMIN_EXPERT_KEYS)[number], string>>,
): Promise<boolean> {
  const clean = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, (v ?? '').trim()]));
  const res = await rpc<unknown>('admin_edit_expert', {
    p_user_id: userId, p_full_name: fullName.trim(), p_details: clean,
  });
  return res === 'ok';
}

/** A track an expert serves in, as admin_expert_tracks lists it. */
export interface ExpertTrackRef {
  id: string;
  title: string;
}

/**
 * Every expert's tracks, by expert id (app repo expert_tracks_admin.sql,
 * admins only). Throws before that SQL has run.
 */
export async function fetchExpertTracks(): Promise<Record<string, ExpertTrackRef[]>> {
  const rows = await rpc<Record<string, unknown>[] | null>('admin_expert_tracks');
  const byExpert: Record<string, ExpertTrackRef[]> = {};
  for (const r of rows ?? []) {
    (byExpert[String(r.user_id)] ??= []).push({ id: String(r.session_id), title: text(r.title) ?? '' });
  }
  return byExpert;
}

/**
 * Sets the tracks an expert serves in to exactly `sessionIds`, in one save, so
 * a move is a single call (admin_set_expert_tracks). The expert gets one
 * notice listing what changed.
 */
export async function setExpertTracks(userId: string, sessionIds: string[]): Promise<ExpertTracksResult> {
  const res = await rpc<unknown>('admin_set_expert_tracks', { p_user_id: userId, p_session_ids: sessionIds });
  return expertTracksResultFrom(res);
}

/** Clears the admin's badge for waiting experts. */
export async function markExpertQueueSeen(): Promise<void> {
  const id = await uid();
  if (!id) return;
  await client().from('profiles').update({ expert_queue_seen_at: new Date().toISOString() }).eq('id', id);
}

// ---------------------------------------------------------------------------
// Rooms (admins write; everyone reads)
// ---------------------------------------------------------------------------

export interface Room {
  id: string;
  name: string;
  sortOrder: number;
}

export async function fetchRooms(): Promise<Room[]> {
  const { data, error } = await client().from('rooms').select()
    .order('sort_order', { ascending: true }).order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    name: typeof r.name === 'string' ? r.name : '',
    sortOrder: typeof r.sort_order === 'number' ? r.sort_order : 0,
  }));
}

export async function createRoom(name: string): Promise<void> {
  const { error } = await client().from('rooms').insert({ name });
  if (error) throw new Error(error.message);
}

export async function renameRoom(id: string, name: string): Promise<void> {
  const { data, error } = await client().from('rooms').update({ name }).eq('id', id).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("You don't have permission to change rooms.");
}

export async function deleteRoom(id: string): Promise<void> {
  const { data, error } = await client().from('rooms').delete().eq('id', id).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("You don't have permission to change rooms.");
}

// ---------------------------------------------------------------------------
// Volunteer hours (volunteers and admins)
// ---------------------------------------------------------------------------

export interface HourLog {
  id: string;
  startedAt: Date;
  endedAt: Date;
  description: string;
}

export const logMinutes = (l: HourLog) =>
  Math.max(0, Math.floor((l.endedAt.getTime() - l.startedAt.getTime()) / 60000));

export async function fetchMyHourLogs(): Promise<HourLog[]> {
  const id = await uid();
  if (!id) return [];
  const { data, error } = await client().from('volunteer_hour_logs')
    .select('id, started_at, ended_at, description').eq('user_id', id)
    .order('started_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    startedAt: new Date(String(r.started_at)),
    endedAt: new Date(String(r.ended_at)),
    description: typeof r.description === 'string' ? r.description : '',
  }));
}

export async function saveHourLog(log: Omit<HourLog, 'id'>, id?: string): Promise<void> {
  const row = {
    started_at: log.startedAt.toISOString(),
    ended_at: log.endedAt.toISOString(),
    description: log.description,
  };
  const table = client().from('volunteer_hour_logs');
  const { error } = id ? await table.update(row).eq('id', id) : await table.insert(row);
  if (error) throw new Error(error.message);
}

export async function deleteHourLog(id: string): Promise<void> {
  const { error } = await client().from('volunteer_hour_logs').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// After the summit: expert feedback and volunteering again
// ---------------------------------------------------------------------------

export type FeedbackKind = 'app' | 'summit' | 'session';

export interface ExpertFeedback {
  kind: FeedbackKind;
  sessionId: string | null;
  rating: number;
  comment: string;
}

export async function fetchMyFeedback(): Promise<ExpertFeedback[]> {
  const id = await uid();
  if (!id) return [];
  const { data, error } = await client().from('expert_feedback')
    .select('kind, session_id, rating, comment').eq('expert_id', id);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    kind: r.kind as FeedbackKind,
    sessionId: r.session_id == null ? null : String(r.session_id),
    rating: Number(r.rating),
    comment: typeof r.comment === 'string' ? r.comment : '',
  }));
}

export async function submitFeedback(items: ExpertFeedback[]): Promise<void> {
  await rpc('submit_expert_feedback', {
    p_items: items.map((i) => ({ kind: i.kind, session_id: i.sessionId, rating: i.rating, comment: i.comment })),
  });
}

export async function fetchMyEafInterest(): Promise<boolean | null> {
  const id = await uid();
  if (!id) return null;
  const { data, error } = await client().from('eaf_future_interest')
    .select('wants_to_volunteer').eq('user_id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return typeof data?.wants_to_volunteer === 'boolean' ? data.wants_to_volunteer : null;
}

export async function setEafInterest(yes: boolean): Promise<void> {
  await rpc('set_eaf_future_interest', { p_yes: yes });
}

// ---------------------------------------------------------------------------
// Metrics (admins)
// ---------------------------------------------------------------------------

export async function fetchSummitMetrics(): Promise<SummitMetrics> {
  return summitMetricsFrom(await rpc<Record<string, unknown> | null>('fetch_summit_metrics'));
}
