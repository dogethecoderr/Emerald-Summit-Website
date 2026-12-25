import { supabase } from '../lib/supabase';
import {
  attachmentTypeForFile,
  formatAnnouncementDate,
  type Announcement,
  type AnnouncementAttachment,
  type AnnouncementCategory,
} from '../models/announcements';

const BUCKET = 'announcement_attachments';
// v2: a browser's saved copy from before the feed started empty held the
// sample posts too, so it's left behind.
const LOCAL_KEY = 'local_announcements_v2';
const LOCAL_CHANNEL = 'emerald-announcements';

/** Fields an admin fills in; everything else is derived or server-assigned. */
export interface AnnouncementDraft {
  title: string;
  body: string;
  category: AnnouncementCategory;
  audience: string;
  /** Set when the post goes to one discipline; unset means Everyone. */
  disciplineId?: string;
  pinned: boolean;
  attachments: AnnouncementAttachment[];
}

export interface AnnouncementAuthor {
  id?: string;
  name: string;
}

/** Where the feed currently comes from. */
export type FeedSource = 'remote' | 'local';

export interface FeedResult {
  announcements: Announcement[];
  source: FeedSource;
  /** Set when a configured backend was tried and failed. */
  error?: string;
}

export function isBackendConfigured(): boolean {
  return supabase !== null;
}

/**
 * Writes only reach other people when there is a real Supabase session:
 * bypass sign-in is local to one browser and has no credentials RLS can
 * check, so the composer says plainly that such a post stays put rather than
 * failing against a policy the author can't see.
 */
export async function canPublishRemotely(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return data.session != null;
}

/** Non-null client for paths already gated by canPublishRemotely(). */
function client() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

interface SharedAttachment {
  url: string;
  path: string;
  name: string;
  type: string;
  size: number;
}

interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  audience: string;
  pinned: boolean;
  created_by: string | null;
  author: string;
  discipline_id?: string | null;
  target_user_id?: string | null;
  attachments: SharedAttachment[] | null;
  created_at: string;
  updated_at?: string;
  edited_at?: string | null;
}

function rowToAnnouncement(row: AnnouncementRow): Announcement {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: 'General',
    audience: row.audience,
    pinned: row.pinned,
    author: row.author,
    authorId: row.created_by ?? undefined,
    disciplineId: row.discipline_id ?? undefined,
    targetUserId: row.target_user_id ?? undefined,
    attachments: (row.attachments ?? []).map((a, index) => ({
      id: a.path || `${row.id}-${index}`,
      title: a.name,
      type: attachmentTypeForFile({ name: a.name, type: a.type }),
      url: safeAttachmentUrl(a.url, attachmentTypeForFile({ name: a.name, type: a.type })),
      path: a.path,
      mimeType: a.type,
      bytes: a.size,
    })),
    date: formatAnnouncementDate(row.created_at),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    editedAt: row.edited_at ?? undefined,
  };
}

/**
 * Only https links open, and photos, video and audio only play from this
 * project's own storage, so a post can't carry a javascript: link or make
 * every reader's browser call some other server.
 */
export function safeAttachmentUrl(raw: string | undefined, type: string): string | undefined {
  if (!raw) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:') return undefined;
  if (type === 'Image' || type === 'Video' || type === 'Audio') {
    const own = import.meta.env.VITE_SUPABASE_URL;
    if (own) {
      try {
        if (url.origin !== new URL(own).origin) return undefined;
      } catch {
        return undefined;
      }
    }
  }
  return url.toString();
}

function draftToRow(draft: AnnouncementDraft, author?: AnnouncementAuthor) {
  return {
    title: draft.title.trim(),
    body: draft.body.trim(),
    audience: draft.audience.trim() || 'Everyone',
    discipline_id: draft.disciplineId ?? null,
    pinned: draft.pinned,
    attachments: draft.attachments.map((a) => ({
      url: a.url ?? '',
      path: a.path ?? '',
      name: a.title,
      type: a.mimeType ?? 'application/octet-stream',
      size: a.bytes ?? 0,
    })),
    ...(author ? { created_by: author.id ?? null, author: author.name } : {}),
  };
}

/**
 * Match the mobile feed's audience rules in addition to database RLS. Personal
 * notices (target_user_id) aren't Announcements: they're in the bell's Notifications
 * list, as in the app. Until that list is available (bellAvailable false),
 * Announcements keeps showing the recipient their own notices.
 */
export function announcementsForUser(
  list: Announcement[],
  audience: {
    userId?: string;
    registeredDisciplines: ReadonlySet<string>;
    canManageDiscipline: (id: string) => boolean;
    bellAvailable?: boolean;
  },
): Announcement[] {
  return list.filter((announcement) => {
    if (announcement.targetUserId) {
      return !audience.bellAvailable && announcement.targetUserId === audience.userId;
    }
    if (!announcement.disciplineId) return true;
    return audience.canManageDiscipline(announcement.disciplineId)
      || audience.registeredDisciplines.has(announcement.disciplineId);
  });
}

/** Pinned first, then newest. Mirrors the announcements_feed_idx ordering. */
export function sortAnnouncements(list: Announcement[]): Announcement[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
    return bTime - aTime;
  });
}

// ---------------------------------------------------------------------------
// Local fallback store
//
// Used when Supabase is unconfigured. Persisted so a reload keeps the demo
// post, and broadcast so other tabs in the same browser update live — the
// closest thing to "every profile at once" that is possible with no backend.
// ---------------------------------------------------------------------------

function readLocal(): Announcement[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    // The feed starts empty: real announcements come from admins.
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Announcement[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal(list: Announcement[]): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
    new BroadcastChannel(LOCAL_CHANNEL).postMessage('changed');
  } catch {
    // Private-mode storage failures shouldn't take the composer down; the
    // in-memory list the caller already holds stays correct for this tab.
  }
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function fetchAnnouncements(): Promise<FeedResult> {
  if (!supabase) {
    return { announcements: sortAnnouncements(readLocal()), source: 'local' };
  }

  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false });

  // Keep a failed real feed separate from private browser-only demo posts.
  if (error) {
    return {
      announcements: [],
      source: 'remote',
      error: error.message,
    };
  }

  return {
    announcements: (data as AnnouncementRow[]).map(rowToAnnouncement),
    source: 'remote',
  };
}

/** One live change the feed can apply without fetching the whole list again. */
export type AnnouncementChange =
  | { type: 'upsert'; announcement: Announcement }
  | { type: 'delete'; id: string };

interface LivePayload {
  eventType?: string;
  new?: Partial<AnnouncementRow> | null;
  old?: Partial<AnnouncementRow> | null;
  errors?: unknown;
}

/**
 * Turns a Realtime message into a change, or undefined when it can't be
 * trusted whole. Realtime drops long values from rows too big to send and
 * says so in `errors`; the caller reloads the feed then.
 */
export function changeFromPayload(payload: LivePayload): AnnouncementChange | undefined {
  if (Array.isArray(payload.errors) ? payload.errors.length > 0 : payload.errors != null) return undefined;
  if (payload.eventType === 'DELETE') {
    const id = payload.old?.id;
    return id ? { type: 'delete', id } : undefined;
  }
  const row = payload.new;
  if (!row?.id || typeof row.title !== 'string' || typeof row.body !== 'string' || !row.created_at) return undefined;
  try {
    return { type: 'upsert', announcement: rowToAnnouncement(row as AnnouncementRow) };
  } catch {
    return undefined;
  }
}

/**
 * Live feed subscription. Calls `onChange` whenever anyone inserts, edits or
 * deletes an announcement. When the message carries the whole row it passes
 * the change, so every open page doesn't fetch the full feed at once; with no
 * change (sign-in, another tab, a cut-short message) the caller re-fetches.
 */
export function subscribeToAnnouncements(onChange: (change?: AnnouncementChange) => void): () => void {
  if (!supabase) {
    const channel = new BroadcastChannel(LOCAL_CHANNEL);
    channel.onmessage = () => onChange();
    return () => channel.close();
  }

  const client = supabase;
  let disposed = false;
  let authVersion = 0;
  let channel: ReturnType<typeof client.channel> | undefined;
  const sync = (signedIn: boolean) => {
    if (disposed) return;
    if (!signedIn && channel) {
      void client.removeChannel(channel);
      channel = undefined;
    } else if (signedIn && !channel) {
      channel = client.channel('public:announcements')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' },
          (payload) => onChange(changeFromPayload(payload as LivePayload)))
        .subscribe();
    }
  };
  const initialVersion = authVersion;
  void client.auth.getSession().then(({ data }) => {
    if (authVersion === initialVersion) sync(data.session != null);
  }).catch(() => {});
  const { data: auth } = client.auth.onAuthStateChange((_event, session) => {
    authVersion++;
    sync(session != null);
    if (!disposed) onChange();
  });
  return () => {
    disposed = true;
    auth.subscription.unsubscribe();
    if (channel) void client.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

/** What posting would do: who gets it, and the email they get. */
export interface AnnouncementReview {
  people: number;
  phones: number;
  emails: number;
  subject: string;
  html: string;
  pushTitle: string;
  pushBody: string;
}

const REVIEW_MESSAGES: Record<string, string> = {
  not_allowed: 'You can’t post to that audience.',
  not_signed_in: 'Sign in again to send this.',
  test_account: 'Test accounts can’t send this. Use your own.',
  email_not_configured: 'Email isn’t set up on the server.',
};

/**
 * The announcement-email Edge Function (app repo). It counts people with the
 * same rules as the real send and writes the email with the same code.
 */
async function announcementEmail(mode: 'preview' | 'test', draft: AnnouncementDraft, fallback: string) {
  const { data, error } = await client().functions.invoke('announcement-email', {
    body: {
      mode,
      title: draft.title.trim(),
      body: draft.body.trim(),
      discipline_id: draft.disciplineId ?? null,
      attachments: draft.attachments.map((a) => ({ name: a.title, url: a.url })),
    },
  });
  if (!error && data) return data as Record<string, unknown>;
  const response = (error as { context?: unknown } | null)?.context;
  const code = response instanceof Response
    ? await response.json().then((b) => String(b?.error ?? ''), () => '')
    : '';
  throw new Error(REVIEW_MESSAGES[code] ?? fallback);
}

/** A post that stays in this browser. */
export const NOBODY: AnnouncementReview = {
  people: 0, phones: 0, emails: 0, subject: '', html: '', pushTitle: '', pushBody: '',
};

export async function fetchReview(draft: AnnouncementDraft): Promise<AnnouncementReview> {
  // A post that stays in this browser reaches nobody.
  if (!(await canPublishRemotely())) return NOBODY;
  const failed = 'Could not check how many people this goes to';
  const res = await announcementEmail('preview', draft, failed);
  if (typeof res.people !== 'number' || typeof res.emails !== 'number') throw new Error(failed);
  return {
    people: res.people,
    phones: Number(res.phones ?? 0),
    emails: res.emails,
    subject: String(res.subject ?? ''),
    html: String(res.html ?? ''),
    pushTitle: String(res.push_title ?? ''),
    pushBody: String(res.push_body ?? ''),
  };
}

/** One copy of the email to the signed-in person's own address, which is returned. */
export async function sendAnnouncementTest(draft: AnnouncementDraft): Promise<string> {
  const res = await announcementEmail('test', draft, 'Couldn’t send the test. Try again.');
  return String(res.sent_to);
}

export async function createAnnouncement(
  draft: AnnouncementDraft,
  author: AnnouncementAuthor,
): Promise<Announcement> {
  if (!(await canPublishRemotely())) {
    const now = new Date().toISOString();
    const created: Announcement = {
      id: `local-${crypto.randomUUID()}`,
      ...draft,
      author: author.name,
      authorId: author.id,
      date: formatAnnouncementDate(now),
      createdAt: now,
      updatedAt: now,
    };
    writeLocal(sortAnnouncements([created, ...readLocal()]));
    return created;
  }

  const { data, error } = await client()
    .from('announcements')
    .insert(draftToRow(draft, author))
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return rowToAnnouncement(data as AnnouncementRow);
}

/** What an edit may change. Audience, pin and author stay as posted. */
export type AnnouncementEdit = Pick<AnnouncementDraft, 'title' | 'body' | 'attachments'>;

function sameEdit(a: Announcement, edit: AnnouncementEdit): boolean {
  const files = (list: AnnouncementAttachment[] | undefined) =>
    JSON.stringify((list ?? []).map((x) => [x.url ?? '', x.path ?? '', x.title]));
  return a.title === edit.title.trim()
    && a.body === edit.body.trim()
    && files(a.attachments) === files(edit.attachments);
}

/**
 * The author's own edit. Only title, body and attachments are sent; the
 * database stamps edited_at, so readers see a small "edited" label and
 * nothing else (no new banner, notification or unread dot).
 */
export async function updateAnnouncement(
  id: string,
  edit: AnnouncementEdit,
): Promise<Announcement> {
  if (!(await canPublishRemotely())) {
    const list = readLocal();
    const index = list.findIndex((a) => a.id === id);
    if (index === -1) throw new Error('Announcement not found');
    const now = new Date().toISOString();
    const changed = !sameEdit(list[index], edit);
    const updated: Announcement = {
      ...list[index],
      title: edit.title.trim(),
      body: edit.body.trim(),
      attachments: edit.attachments,
      updatedAt: now,
      editedAt: changed ? now : list[index].editedAt,
    };
    list[index] = updated;
    writeLocal(sortAnnouncements(list));
    return updated;
  }

  const row = draftToRow({ ...edit, category: 'General', audience: '', pinned: false });
  // An update RLS refuses matches no rows instead of erroring.
  const { data, error } = await client()
    .from('announcements')
    .update({ title: row.title, body: row.body, attachments: row.attachments })
    .eq('id', id)
    .select('*');

  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error('Your changes were not saved. You can only edit your own posts.');
  }
  return rowToAnnouncement(data[0] as AnnouncementRow);
}

export async function deleteAnnouncement(id: string): Promise<void> {
  if (!(await canPublishRemotely())) {
    writeLocal(readLocal().filter((a) => a.id !== id));
    return;
  }

  // A delete RLS refuses matches no rows instead of erroring, so ask for the
  // row back, then clean up its files (the app does both).
  const { data, error } = await client().from('announcements').delete().eq('id', id).select('*');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error("This post wasn't deleted. Only organizers can delete posts for everyone.");
  const paths = (data as AnnouncementRow[])
    .flatMap((row) => rowToAnnouncement(row).attachments ?? [])
    .map((a) => a.path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);
  if (paths.length) await client().storage.from(BUCKET).remove(paths).catch(() => {});
}

/** Pin/unpin without opening the composer. */
export async function setAnnouncementPinned(
  id: string,
  pinned: boolean,
): Promise<void> {
  if (!(await canPublishRemotely())) {
    const list = readLocal();
    const index = list.findIndex((a) => a.id === id);
    if (index === -1) return;
    list[index] = { ...list[index], pinned };
    writeLocal(sortAnnouncements(list));
    return;
  }

  const { error } = await client()
    .from('announcements')
    .update({ pinned })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Read state and "Remove from my feed" (the app's announcement_reads and
// announcement_dismissals, so both follow the account across devices)
// ---------------------------------------------------------------------------

async function signedInUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Ids this account has opened (opened_at set), like the app's dots. Null when signed out. */
export async function fetchOpenedIds(): Promise<Set<string> | null> {
  if (!(await signedInUserId())) return null;
  const { data, error } = await client().from('announcement_reads').select('announcement_id, opened_at');
  if (error) return new Set();
  return new Set(
    (data as { announcement_id: string; opened_at: string | null }[])
      .filter((r) => r.opened_at != null)
      .map((r) => String(r.announcement_id)),
  );
}

/** Ids this account has seen at all (any announcement_reads row): the app's badge. */
export async function fetchSeenIds(): Promise<Set<string> | null> {
  if (!(await signedInUserId())) return null;
  const { data, error } = await client().from('announcement_reads').select('announcement_id');
  if (error) return new Set();
  return new Set((data as { announcement_id: string }[]).map((r) => String(r.announcement_id)));
}

/**
 * Marks posts seen, the way the app does when the News tab opens. Keeps any
 * opened_at already there, so the per-post dots aren't cleared.
 */
export async function markSeen(ids: string[]): Promise<void> {
  const userId = await signedInUserId();
  if (!userId || ids.length === 0) return;
  await client().from('announcement_reads').upsert(
    ids.map((id) => ({ user_id: userId, announcement_id: id })),
    { onConflict: 'user_id,announcement_id', ignoreDuplicates: true },
  );
}

/** Marks posts opened. Best-effort, like the app: a failure leaves them unread. */
export async function markOpened(ids: string[]): Promise<void> {
  const userId = await signedInUserId();
  if (!userId || ids.length === 0) return;
  const openedAt = new Date().toISOString();
  await client().from('announcement_reads').upsert(
    ids.map((id) => ({ user_id: userId, announcement_id: id, opened_at: openedAt })),
    { onConflict: 'user_id,announcement_id' },
  );
}

/** Ids this account removed from its own feed. Null when signed out. */
export async function fetchDismissedIds(): Promise<Set<string> | null> {
  if (!(await signedInUserId())) return null;
  const { data, error } = await client().from('announcement_dismissals').select('announcement_id');
  if (error) return new Set();
  return new Set((data as { announcement_id: string }[]).map((r) => String(r.announcement_id)));
}

/** "Remove from my feed": hidden only for this account. */
export async function hideForMe(id: string): Promise<void> {
  const userId = await signedInUserId();
  if (!userId) throw new Error('Sign in to remove posts from your feed.');
  const { error } = await client().from('announcement_dismissals').upsert(
    { user_id: userId, announcement_id: id },
    { onConflict: 'user_id,announcement_id', ignoreDuplicates: true },
  );
  if (error) throw new Error(error.message);
}

/** Undo of hideForMe. */
export async function unhideForMe(id: string): Promise<void> {
  const userId = await signedInUserId();
  if (!userId) return;
  const { error } = await client().from('announcement_dismissals').delete()
    .eq('user_id', userId).eq('announcement_id', id);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Attachments
// ---------------------------------------------------------------------------

/** Shared announcement_attachments bucket limit (mobile storage_upload_limits.sql). */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/**
 * Upload one file and return the attachment record to store on the
 * announcement. Without a backend the file stays an object URL: good enough
 * to preview in this tab, and the composer warns that it won't travel.
 */
export async function uploadAttachment(
  file: File,
): Promise<AnnouncementAttachment> {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(`${file.name} is larger than the 10 MB limit`);
  }

  const base: AnnouncementAttachment = {
    id: crypto.randomUUID(),
    title: file.name,
    type: attachmentTypeForFile(file),
    mimeType: file.type || undefined,
    bytes: file.size,
  };

  if (!supabase || !(await canPublishRemotely())) {
    return { ...base, url: URL.createObjectURL(file) };
  }

  // Keep the extension so the browser and storage agree on content type, and
  // prefix with a uuid so two "map.pdf" uploads can coexist.
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const { data: auth } = await client().auth.getSession();
  if (!auth.session) throw new Error('Not signed in');
  const path = `${auth.session.user.id}/${base.id}-${safeName}`;

  const { error } = await client().storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type || 'application/octet-stream', cacheControl: '31536000', upsert: false });

  if (error) throw new Error(`${file.name}: ${error.message}`);

  const { data } = client().storage.from(BUCKET).getPublicUrl(path);
  return { ...base, path, url: data.publicUrl };
}

/** Remove an uploaded object; best-effort, so a failed cleanup never blocks. */
export async function removeAttachmentFile(
  attachment: AnnouncementAttachment,
): Promise<void> {
  if (!supabase || !attachment.path) return;
  await client().storage.from(BUCKET).remove([attachment.path]);
}
