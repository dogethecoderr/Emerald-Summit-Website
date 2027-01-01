// Team profiles from the database (app repo supabase/team_accounts.sql,
// Dec 19, 2026). The Team page and the discipline pages' Team tabs read
// public_team_members(); until it loads, or if it is not there, they show the
// profiles written into the code (src/models/team.ts), which also seeded the
// table. Admins edit any profile and link it to an account (/admin/team); a
// linked member edits their own bio and photo (Edit profile).
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { TEAM_MEMBERS, TEAM_SECTIONS, type TeamAffiliation, type TeamMember, type TeamSection } from '../models/team';
import { isTeamAffiliation, teamMentions } from '../models/teamLinks';

function client() {
  if (!supabase) throw new Error('This needs the Summit database.');
  return supabase;
}

async function rpc<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(name, params);
  if (error) throw new Error(error.message);
  return data as T;
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const SECTION_KEYS = new Set<string>(TEAM_SECTIONS.map((s) => s.key));

/** A database row as the website's TeamMember. Unknown link keys are dropped. */
export function teamMemberFromRow(r: Record<string, unknown>): TeamMember {
  const id = String(r.id);
  const affiliations = (Array.isArray(r.affiliations) ? r.affiliations : [])
    .filter((k): k is TeamAffiliation => isTeamAffiliation(k));
  const section = SECTION_KEYS.has(String(r.section)) ? (String(r.section) as TeamSection) : 'ambassadors';
  return {
    id,
    name: text(r.name),
    role: text(r.role),
    section,
    leadsSection: r.leads_section === true || undefined,
    photo: teamPhoto(text(r.photo_url)),
    bio: text(r.bio),
    affiliations,
    mentions: teamMentions(id, affiliations, TEAM_MEMBERS),
  };
}

/** The site's own pictures or our storage; a member types theirs, so nothing else is loaded. */
function teamPhoto(url: string): string | undefined {
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '');
  return url.startsWith('/team/') || (base && url.startsWith(`${base}/storage/v1/object/public/team_photos/`)) ? url : undefined;
}

export async function fetchPublicTeam(): Promise<TeamMember[]> {
  const rows = await rpc<Record<string, unknown>[]>('public_team_members');
  return (rows ?? []).map(teamMemberFromRow);
}

// One shared copy for every Team view on the page; refreshTeam() after an edit.
let cache: readonly TeamMember[] = TEAM_MEMBERS;
let loading: Promise<void> | null = null;
const listeners = new Set<(m: readonly TeamMember[]) => void>();

function load(force = false): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (loading && !force) return loading;
  loading = fetchPublicTeam()
    .then((rows) => {
      // An empty answer means the table is not set up yet: keep the built-in list.
      if (rows.length > 0) {
        cache = rows;
        listeners.forEach((l) => l(cache));
      }
    })
    .catch(() => {
      // Before team_accounts.sql runs: the built-in list stays.
    });
  return loading;
}

export function refreshTeam(): Promise<void> {
  return load(true);
}

/** The Team, starting from the built-in profiles and switching to the database's once loaded. */
export function useTeamMembers(): readonly TeamMember[] {
  const [members, setMembers] = useState(cache);
  useEffect(() => {
    listeners.add(setMembers);
    setMembers(cache);
    void load();
    return () => { listeners.delete(setMembers); };
  }, []);
  return members;
}

// ---------------------------------------------------------------------------
// The signed-in member's own Team profile
// ---------------------------------------------------------------------------

/** The Team profile an admin linked to this account, or null (also before the SQL runs). */
export async function fetchMyTeamMember(): Promise<TeamMember | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('my_team_member');
  if (error) return null;
  const rows = (data ?? []) as Record<string, unknown>[];
  return rows.length ? teamMemberFromRow(rows[0]) : null;
}

/** Saves the member's own bio and photo. False if they are no longer linked. */
export async function editMyTeamProfile(bio: string, photoUrl: string): Promise<boolean> {
  const res = await rpc<string>('edit_my_team_profile', { p_bio: bio, p_photo_url: photoUrl || null });
  if (res === 'ok') void refreshTeam();
  return res === 'ok';
}

// ---------------------------------------------------------------------------
// Admins
// ---------------------------------------------------------------------------

export interface TeamAccount { id: string; name: string; email: string; role: string }

export interface AdminTeamMember extends TeamMember {
  account: TeamAccount | null;
  /** The one unlinked account whose name matches exactly, if there is one. */
  suggested: TeamAccount | null;
  /** Link keys the website does not know (kept as they are on save). */
  unknownAffiliations: string[];
}

function account(id: unknown, name: unknown, email: unknown, role?: unknown): TeamAccount | null {
  return typeof id === 'string' && id ? { id, name: text(name), email: text(email), role: text(role) } : null;
}

export async function fetchAdminTeam(): Promise<AdminTeamMember[]> {
  const rows = await rpc<Record<string, unknown>[]>('admin_team_members');
  return (rows ?? []).map((r) => ({
    ...teamMemberFromRow(r),
    account: account(r.user_id, r.account_name, r.account_email, r.account_role),
    suggested: account(r.suggested_user_id, r.suggested_name, r.suggested_email),
    unknownAffiliations: (Array.isArray(r.affiliations) ? r.affiliations : [])
      .filter((k): k is string => typeof k === 'string' && !isTeamAffiliation(k)),
  }));
}

export interface FoundAccount extends TeamAccount { teamId: string | null }

export async function findAccounts(query: string): Promise<FoundAccount[]> {
  const rows = await rpc<Record<string, unknown>[]>('admin_find_accounts', { p_query: query });
  return (rows ?? []).map((r) => ({
    ...account(r.id, r.full_name, r.email, r.role)!,
    teamId: typeof r.team_id === 'string' ? r.team_id : null,
  }));
}

export interface TeamMemberFields {
  name: string;
  role: string;
  section: TeamSection;
  leads_section: boolean;
  photo_url: string;
  bio: string;
  affiliations: string[];
}

/** Creates (id null) or updates a Team profile; returns its id, or null if it was removed meanwhile. */
export async function saveTeamMember(id: string | null, fields: TeamMemberFields): Promise<string | null> {
  const res = await rpc<string>('admin_save_team_member', {
    p_id: id,
    p_member: { ...fields, photo_url: fields.photo_url || null },
  });
  void refreshTeam();
  return res === 'not_found' ? null : res;
}

export async function deleteTeamMember(id: string): Promise<void> {
  await rpc<string>('admin_delete_team_member', { p_id: id });
  void refreshTeam();
}

export type LinkResult = 'ok' | 'not_found' | 'no_account' | 'account_already_linked';

export async function linkTeamMember(id: string, userId: string | null): Promise<LinkResult> {
  return rpc<LinkResult>('admin_link_team_member', { p_id: id, p_user_id: userId });
}

/** True when an error means team_accounts.sql has not run yet. */
export function teamTableMissing(e: unknown): boolean {
  return e instanceof Error && /team_member|find_accounts|schema cache|does not exist/i.test(e.message);
}
