import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from './AuthContext';
import { useSchedule } from './ScheduleContext';
import { useNotifications } from './NotificationsContext';
import { MOCK_SESSIONS } from '../models/sessions';
import { canEditVerse, useSummitContent } from '../services/summitContent';
import {
  createAnnouncement,
  announcementsForUser,
  deleteAnnouncement,
  canPublishRemotely,
  fetchAnnouncements,
  fetchDismissedIds,
  fetchOpenedIds,
  fetchSeenIds,
  hideForMe,
  markOpened,
  markSeen,
  unhideForMe,
  updateAnnouncement,
  isBackendConfigured,
  sortAnnouncements,
  subscribeToAnnouncements,
  type AnnouncementChange,
  type AnnouncementDraft,
  type AnnouncementEdit,
} from '../services/announcements';
import { bannerFor, canEditAnnouncement, postAudiences, type Announcement } from '../models/announcements';

interface AnnouncementsContextValue {
  announcements: Announcement[];
  loading: boolean;
  error: string | null;
  /** True for admins: delete for everyone. */
  canManage: boolean;
  /** Admins, and volunteers with can_post_announcements: the New button. */
  canPost: boolean;
  /** False when posts can't leave this browser (no backend, or no admin session). */
  live: boolean;
  /** Whether a Supabase client exists at all. */
  configured: boolean;
  refresh: () => Promise<void>;
  create: (draft: AnnouncementDraft) => Promise<void>;
  /** The author's own edit; readers only see an "edited" label. */
  edit: (id: string, changes: AnnouncementEdit) => Promise<void>;
  /** Whether this account wrote [announcement] and may still edit it. */
  canEdit: (announcement: Announcement) => boolean;
  remove: (id: string) => Promise<void>;
  /** Posts this account hasn't seen yet: the badge, like the app's News tab. */
  unreadCount: number;
  isUnread: (id: string) => boolean;
  markRead: (id: string) => void;
  /** Marks every post seen (clears the badge), as opening News does in the app. */
  markAllRead: () => void;
  /** "Remove from my feed": hidden only for this account (announcement_dismissals). */
  hide: (id: string) => Promise<void>;
  unhide: (id: string) => Promise<void>;
}

/** Without a backend (tests, offline work) read state lives in this browser.
 *  Signed in, it's the shared announcement_reads table, as in the app. */
function readKey(userId: string | undefined): string {
  return `announcement_reads:${userId ?? 'guest'}`;
}

function loadReadIds(userId: string | undefined): Set<string> {
  try {
    const raw = localStorage.getItem(readKey(userId));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveReadIds(userId: string | undefined, ids: Set<string>): void {
  try {
    localStorage.setItem(readKey(userId), JSON.stringify([...ids]));
  } catch {
    // Storage full or blocked: read state just won't persist.
  }
}

const AnnouncementsContext = createContext<AnnouncementsContextValue | undefined>(
  undefined,
);

export function AnnouncementsProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const contentVersion = useSummitContent();
  const { mySchedule, expertSchedule, spectating } = useSchedule();
  // Empty until the feed loads; there are no sample posts for real users.
  const [storedAnnouncements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const userId = profile?.id;
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  // True once read state comes from the shared tables for this account.
  const [sharedState, setSharedState] = useState(false);
  const [feedUserId, setFeedUserId] = useState(userId);
  // Personal notices move to the bell once its list has loaded.
  const { available: bellAvailable } = useNotifications();
  const announcements = useMemo(() => {
    if (feedUserId !== userId) return [];
    const registered = new Set([...mySchedule, ...expertSchedule, ...spectating]);
    const disciplines = new Set(MOCK_SESSIONS.filter((s) => registered.has(s.id)).map((s) => s.track));
    return announcementsForUser(storedAnnouncements.filter((a) => !hiddenIds.has(a.id)), {
      userId,
      registeredDisciplines: disciplines,
      canManageDiscipline: (id) => canEditVerse(profile, id),
      bellAvailable,
    });
  }, [storedAnnouncements, hiddenIds, feedUserId, userId, profile, mySchedule, expertSchedule, spectating, contentVersion, bellAvailable]);
  const activeUser = useRef(userId);
  activeUser.current = userId;

  // The app's in-app banner: a post that reaches this person arriving while
  // the site is open shows as a toast. Ids seen at the last load, per account.
  const navigate = useNavigate();
  const known = useRef<{ user: string | undefined; ids: Set<string> } | null>(null);
  const bannerContext = useRef<{ userId?: string; isAdmin: boolean; reaches: (id: string) => boolean }>({ userId, isAdmin: false, reaches: () => false });
  bannerContext.current = {
    userId,
    isAdmin: profile?.role === 'admin',
    reaches: (id: string) => canEditVerse(profile, id)
      || MOCK_SESSIONS.some((s) => s.track === id && [...mySchedule, ...expertSchedule, ...spectating].includes(s.id)),
  };
  const [readIds, setReadIds] = useState<Set<string>>(() => loadReadIds(userId));
  // Seen at all (any announcement_reads row); null until loaded from the database.
  const [seenIds, setSeenIds] = useState<Set<string> | null>(null);

  // Switching accounts loads that account's read and hidden state.
  useEffect(() => {
    let current = true;
    setReadIds(loadReadIds(userId));
    setSeenIds(null);
    setHiddenIds(new Set());
    setSharedState(false);
    void Promise.all([fetchOpenedIds(), fetchDismissedIds(), fetchSeenIds()])
      .then(([opened, dismissed, seen]) => {
        if (!current || opened == null) return;
        setReadIds(opened);
        setSeenIds(seen ?? new Set());
        setHiddenIds(dismissed ?? new Set());
        setSharedState(true);
      })
      .catch(() => {
        // Unreachable: keep this browser's copy until the next load.
      });
    return () => { current = false; };
  }, [userId]);

  const markRead = useCallback(
    (id: string) => {
      setReadIds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev).add(id);
        if (!sharedState) saveReadIds(userId, next);
        return next;
      });
      if (sharedState) {
        setSeenIds((prev) => (prev?.has(id) ? prev : new Set([...(prev ?? []), id])));
        void markOpened([id]).catch(() => {});
      }
    },
    [userId, sharedState],
  );

  const markAllRead = useCallback(() => {
    if (sharedState) {
      // Seen, not opened: the per-post dots stay until each post is opened.
      const ids = announcements.map((a) => a.id).filter((id) => !seenIds?.has(id));
      if (ids.length === 0) return;
      setSeenIds((prev) => new Set([...(prev ?? []), ...ids]));
      void markSeen(ids).catch(() => {});
      return;
    }
    const ids = announcements.map((a) => a.id).filter((id) => !readIds.has(id));
    // Nothing new: a fresh Set here changed markAllRead, which re-ran the
    // Announcements page's effect, which called this again, forever.
    if (ids.length === 0) return;
    setReadIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      saveReadIds(userId, next);
      return next;
    });
  }, [announcements, readIds, seenIds, userId, sharedState]);

  const hide = useCallback(async (id: string) => {
    setHiddenIds((prev) => new Set(prev).add(id));
    try {
      await hideForMe(id);
    } catch (err) {
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      throw err;
    }
  }, []);

  const unhide = useCallback(async (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    await unhideForMe(id);
  }, []);

  const isUnread = useCallback((id: string) => !readIds.has(id), [readIds]);
  const unreadCount = useMemo(
    () => announcements.filter((a) => !(sharedState && seenIds ? seenIds.has(a.id) || readIds.has(a.id) : readIds.has(a.id))).length,
    [announcements, readIds, seenIds, sharedState],
  );

  // React Router gives a new navigate function on every route change. Kept in a
  // ref, it no longer rebuilds refresh/applyChange, which used to empty and
  // reload the whole feed and reopen its live channel on every page change.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const showBanner = useCallback((added: Announcement[]) => {
    const banner = bannerFor(added, bannerContext.current);
    if (!banner) return;
    toast(banner.title, {
      description: banner.body.length > 140 ? `${banner.body.slice(0, 139).trimEnd()}…` : banner.body,
      action: { label: 'Open', onClick: () => navigateRef.current(banner.to) },
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const result = await fetchAnnouncements();
      const remotelyWritable = result.source === 'remote' && !result.error &&
        isBackendConfigured() && (await canPublishRemotely());
      if (activeUser.current !== userId) return;
      if (!result.error && result.source === 'remote') {
        const before = known.current;
        known.current = { user: userId, ids: new Set(result.announcements.map((a) => a.id)) };
        if (before && before.user === userId) {
          showBanner(result.announcements.filter((a) => !before.ids.has(a.id)));
        }
      }
      setFeedUserId(userId);
      // A failed reload keeps the posts already on screen and only reports the error.
      if (!result.error) setAnnouncements(sortAnnouncements(result.announcements));
      setError(result.error ?? null);
      // Live means a post will actually reach other people: the feed is
      // served remotely and this admin has real credentials behind it.
      setLive(remotelyWritable);
    } catch (err: any) {
      if (activeUser.current !== userId) return;
      setError(err?.message ?? 'Could not load announcements');
      setLive(false);
    } finally {
      if (activeUser.current === userId) setLoading(false);
    }
  }, [userId, showBanner]);

  // Applies one live change to the list already on screen. Fetching the whole
  // feed on every post would make every open page hit the database at once.
  // Before this account's first load finishes there is nothing to patch, so
  // it loads instead.
  const applyChange = useCallback((change: AnnouncementChange) => {
    const seen = known.current;
    if (!seen || seen.user !== userId) {
      void refresh();
      return;
    }
    if (change.type === 'delete') {
      seen.ids.delete(change.id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== change.id));
      return;
    }
    const item = change.announcement;
    if (!seen.ids.has(item.id)) {
      seen.ids.add(item.id);
      showBanner([item]);
    }
    setAnnouncements((prev) => sortAnnouncements([item, ...prev.filter((a) => a.id !== item.id)]));
  }, [userId, refresh, showBanner]);

  useEffect(() => {
    setFeedUserId(userId);
    setAnnouncements([]);
    setLoading(true);
    void refresh();
    // Every write anywhere lands here, which is what keeps a new post visible
    // on other people's screens without a reload.
    return subscribeToAnnouncements((change) => {
      if (change) applyChange(change);
      else void refresh();
    });
  }, [refresh, applyChange, userId]);

  const create = useCallback(
    async (draft: AnnouncementDraft) => {
      const created = await createAnnouncement(draft, {
        id: profile?.id,
        name: profile?.name ?? 'Summit Organizer',
      });
      // Optimistic: realtime will confirm, but the author shouldn't wait for
      // a round trip to see their own post.
      setAnnouncements((prev) => sortAnnouncements([created, ...prev]));
    },
    [profile],
  );

  const edit = useCallback(async (id: string, changes: AnnouncementEdit) => {
    const updated = await updateAnnouncement(id, changes);
    // Same place in the feed: the order is by when it was posted.
    setAnnouncements((prev) => sortAnnouncements(prev.map((a) => (a.id === id ? updated : a))));
  }, []);

  const canEdit = useCallback(
    (announcement: Announcement) => canEditAnnouncement(announcement, profile),
    [profile],
  );

  const remove = useCallback(async (id: string) => {
    await deleteAnnouncement(id);
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const value = useMemo<AnnouncementsContextValue>(
    () => ({
      announcements,
      loading,
      error,
      canManage: profile?.role === 'admin',
      canPost: postAudiences(profile).length > 0,
      live,
      configured: isBackendConfigured(),
      refresh,
      create,
      edit,
      canEdit,
      remove,
      unreadCount,
      isUnread,
      markRead,
      markAllRead,
      hide,
      unhide,
    }),
    [
      announcements,
      loading,
      error,
      live,
      profile,
      refresh,
      create,
      edit,
      canEdit,
      remove,
      unreadCount,
      isUnread,
      markRead,
      markAllRead,
      hide,
      unhide,
    ],
  );

  return (
    <AnnouncementsContext.Provider value={value}>
      {children}
    </AnnouncementsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAnnouncements(): AnnouncementsContextValue {
  const ctx = useContext(AnnouncementsContext);
  if (ctx === undefined) {
    throw new Error('useAnnouncements must be used within AnnouncementsProvider');
  }
  return ctx;
}
