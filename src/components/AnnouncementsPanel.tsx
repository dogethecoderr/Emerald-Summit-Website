import { useMemo } from 'react';
import {
  Pin,
  ChevronRight,
  Link2,
  Download,
  Trash2,
  Plus,
  EyeOff,
  MoreHorizontal,
  Pencil,
} from '@/components/icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type {
  Announcement,
  AnnouncementAttachment,
} from '../models/announcements';
import { formatBytes, INLINE_ATTACHMENT_TYPES } from '../models/announcements';
import { ATTACHMENT_ICON, AttachmentBlock } from './AttachmentPreview';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const COMPACT_COUNT = 3;

/**
 * Posting, editing and deleting. The person who wrote a post can edit its
 * title, text and attachments; readers only see a small "edited" label.
 */
export interface AnnouncementAdminProps {
  /** Admins: Delete on each post. */
  canManage?: boolean;
  /** Set only for accounts that may post (admins, volunteers with the flag). */
  onCompose?: () => void;
  onDelete?: (announcement: Announcement) => void;
  /** Edit on the posts [canEdit] allows (the author's own). */
  onEdit?: (announcement: Announcement) => void;
  canEdit?: (announcement: Announcement) => boolean;
}

function editedLabel(iso: string): string {
  return `Edited ${new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

/** Read state, owned by AnnouncementsContext; omit to show everything as read. */
export interface AnnouncementReadProps {
  isUnread?: (id: string) => boolean;
  onMarkRead?: (id: string) => void;
  /** "Remove this announcement from my feed" in the ⋯ menu (hidden only for this account; the page confirms first). */
  onHide?: (announcement: Announcement) => void;
}

function AttachmentRow({ attachment }: { attachment: AnnouncementAttachment }) {
  const Icon = ATTACHMENT_ICON[attachment.type];
  const isOpen = attachment.type === 'Link' || attachment.type === 'Form';
  const size = formatBytes(attachment.bytes) ?? attachment.size;

  if (!attachment.url) return null;
  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noreferrer"
      {...(isOpen ? {} : { download: attachment.title })}
      className="group flex w-full items-center gap-3 rounded-lg border border-border/70 bg-secondary/40 px-3 py-2.5 text-left transition-colors hover:border-emerald-glow/40 hover:bg-accent/50"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald/15 text-emerald-mint">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">
          {attachment.title}
        </span>
        <span className="block text-[11px] text-muted-foreground">
          {attachment.type}
          {size ? ` · ${size}` : ''}
        </span>
      </span>
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-mint opacity-70 transition-opacity group-hover:opacity-100">
        {isOpen ? <Link2 className="h-3 w-3" /> : <Download className="h-3 w-3" />}
        {isOpen ? 'Open' : 'Get'}
      </span>
    </a>
  );
}

export function AnnouncementItem({
  announcement,
  unread = false,
  onMarkRead,
  onHide,
  canManage = false,
  onDelete,
  onEdit,
  canEdit,
}: {
  announcement: Announcement;
  unread?: boolean;
  onMarkRead?: (id: string) => void;
  onHide?: (announcement: Announcement) => void;
} & AnnouncementAdminProps) {
  const attachments = announcement.attachments ?? [];
  // Media plays in the body of the post; documents and links stay as rows.
  const inline = attachments.filter(
    (a) => INLINE_ATTACHMENT_TYPES.includes(a.type) && a.url,
  );
  const listed = attachments.filter((a) => !inline.includes(a));
  const editable = onEdit != null && (canEdit?.(announcement) ?? false);

  return (
    // Opening an unread item (clicking anywhere in it) marks it read.
    <article
      onClick={unread && onMarkRead ? () => onMarkRead(announcement.id) : undefined}
      className={cn(
        'rounded-xl border p-4 transition-colors',
        unread
          ? 'cursor-pointer border-rose-200 bg-rose-50/70 hover:bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/15'
          : 'border-border/60 bg-card/50',
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px]">
        {unread && (
          <span className="inline-flex items-center gap-1.5 font-bold text-rose-600">
            <span className="h-2 w-2 rounded-full bg-rose-600" aria-hidden />
            New
          </span>
        )}
        {announcement.pinned && (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
            <Pin className="h-3 w-3" weight="fill" /> Pinned
          </span>
        )}
        <span className="text-muted-foreground">{announcement.audience}</span>
        <span className="ml-auto text-muted-foreground">
          {announcement.date}
          {announcement.editedAt && (
            <span title={editedLabel(announcement.editedAt)}> · edited</span>
          )}
        </span>
        {(onHide || editable || (canManage && onDelete)) && (
          // Out of the way on purpose: removing a post from your feed can't be
          // undone, so it sits behind ⋯ and asks first (AnnouncementsPage).
          <DropdownMenu>
            <DropdownMenuTrigger
              onClick={(e) => e.stopPropagation()}
              aria-label={`More options for ${announcement.title}`}
              className="-my-1 -mr-1.5 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              {editable && (
                <DropdownMenuItem onSelect={() => onEdit?.(announcement)}>
                  <Pencil className="h-4 w-4" /> Edit
                </DropdownMenuItem>
              )}
              {onHide && (
                <DropdownMenuItem onSelect={() => onHide(announcement)}>
                  <EyeOff className="h-4 w-4" /> Remove this announcement from my feed
                </DropdownMenuItem>
              )}
              {canManage && onDelete && (
                <DropdownMenuItem onSelect={() => onDelete(announcement)} className="text-destructive focus:text-destructive">
                  <Trash2 className="h-4 w-4" /> Delete for everyone
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <h3
        className={cn(
          'text-[15px] leading-snug',
          unread ? 'font-bold' : 'font-semibold text-foreground/90',
        )}
      >
        {announcement.title}
      </h3>
      <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">
        {announcement.body}
      </p>
      <div className="mt-1.5 text-[11px] text-muted-foreground/80">
        Posted by {announcement.author}
      </div>

      {inline.length > 0 && (
        <div className="mt-3 space-y-2">
          {inline.map((a) => (
            <AttachmentBlock key={a.id} attachment={a} />
          ))}
        </div>
      )}

      {listed.length > 0 && (
        <div className="mt-3 space-y-2">
          {listed.map((a) => (
            <AttachmentRow key={a.id} attachment={a} />
          ))}
        </div>
      )}

    </article>
  );
}

export default function AnnouncementsPanel({
  announcements,
  variant = 'full',
  onViewAll,
  canManage = false,
  onCompose,
  onDelete,
  onEdit,
  canEdit,
  isUnread,
  onMarkRead,
  onHide,
}: {
  announcements: Announcement[];
  /** 'compact' = top-3 preview with a "View all" link (Dashboard use).
   *  'full' = the whole feed (Announcements), like the app's News tab. */
  variant?: 'compact' | 'full';
  onViewAll?: () => void;
} & AnnouncementAdminProps &
  AnnouncementReadProps) {
  const pinnedCount = announcements.filter((a) => a.pinned).length;
  const unreadCount = isUnread
    ? announcements.filter((a) => isUnread(a.id)).length
    : 0;

  const sorted = useMemo(
    () =>
      [...announcements].sort((a, b) =>
        a.pinned === b.pinned ? 0 : a.pinned ? -1 : 1,
      ),
    [announcements],
  );

  const isFull = variant === 'full';
  const visible = isFull ? sorted : sorted.slice(0, COMPACT_COUNT);

  return (
    <section className="glass rounded-2xl p-5">
      <div
        className={cn(
          'mb-4 flex items-center justify-between gap-2',
          !isFull && 'border-b border-border pb-4',
        )}
      >
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold">Announcements</h2>
          {(unreadCount > 0 || pinnedCount > 0) && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {unreadCount > 0 && (
                <span className="font-semibold text-rose-600">{unreadCount} unread</span>
              )}
              {unreadCount > 0 && pinnedCount > 0 && (
                <span aria-hidden="true"> · </span>
              )}
              {pinnedCount > 0 && <span>{pinnedCount} pinned</span>}
            </p>
          )}
        </div>
        {onCompose && (
          <Button size="sm" className="h-8 shrink-0" onClick={onCompose}>
            <Plus className="h-3.5 w-3.5" /> New
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {visible.map((a) => (
          <AnnouncementItem
            key={a.id}
            announcement={a}
            unread={isUnread?.(a.id) ?? false}
            onMarkRead={onMarkRead}
            onHide={onHide}
            canManage={canManage}
            onDelete={onDelete}
            onEdit={onEdit}
            canEdit={canEdit}
          />
        ))}
        {announcements.length === 0 && (
          <div className={cn('text-center text-sm text-muted-foreground', isFull ? 'py-10' : 'py-6')}>
            No announcements yet.
          </div>
        )}
      </div>

      {!isFull && onViewAll && (
        <button
          onClick={onViewAll}
          type="button"
          className="-mb-2 mt-1 inline-flex items-center gap-1 py-2 text-xs font-semibold text-emerald-mint transition-colors hover:text-emerald-glow"
        >
          View all <ChevronRight className="h-3 w-3" />
        </button>
      )}
    </section>
  );
}
