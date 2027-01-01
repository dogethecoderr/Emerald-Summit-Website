import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  UploadCloud,
  X,
  Loader2,
  AlertTriangle,
} from '@/components/icons';
import { toast } from 'sonner';
import {
  formatBytes,
  postAudiences,
  type Announcement,
  type AnnouncementAttachment,
  type PostAudience,
} from '../models/announcements';
import {
  uploadAttachment,
  removeAttachmentFile,
  fetchReview,
  NOBODY,
  sendAnnouncementTest,
  type AnnouncementDraft,
  type AnnouncementReview,
} from '../services/announcements';
import { peopleCount, previewDocument, typedOut } from '../models/broadcast';
import { useAnnouncements } from '../context/AnnouncementsContext';
import { useAuth } from '../context/AuthContext';
import AttachmentPreview from './AttachmentPreview';
import PushPreview from './PushPreview';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

function emptyDraft(audience: PostAudience | undefined): AnnouncementDraft {
  return {
    title: '',
    body: '',
    category: 'General',
    audience: audience?.label ?? 'Everyone',
    disciplineId: audience && audience.value !== 'everyone' ? audience.value : undefined,
    pinned: false,
    attachments: [],
  };
}

function draftFrom(announcement: Announcement): AnnouncementDraft {
  return {
    title: announcement.title,
    body: announcement.body,
    category: announcement.category,
    audience: announcement.audience,
    disciplineId: announcement.disciplineId,
    pinned: announcement.pinned,
    attachments: announcement.attachments ?? [],
  };
}

/**
 * New post, like the app's announcement_compose_screen: subject, message,
 * audience (Everyone or a discipline), pin, photos and files. A new post goes
 * through a review first: how many people it emails and pushes to, how both
 * look (with a test email to yourself), and the post. One to Everyone also asks for its subject typed out. With [editing],
 * the author fixes the subject, message and files of a post they wrote; the
 * audience and pin stay as posted, and readers only see an "edited" label.
 */
export default function AnnouncementComposer({
  open,
  onOpenChange,
  editing = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: Announcement | null;
}) {
  const { create, edit, live, configured } = useAnnouncements();
  const { profile } = useAuth();
  const audiences = postAudiences(profile);
  const [draft, setDraft] = useState<AnnouncementDraft>(() => emptyDraft(audiences[0]));
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reach, setReach] = useState<AnnouncementReview | null>(null);
  const [reachFailed, setReachFailed] = useState(false);
  const [typed, setTyped] = useState('');
  const [testing, setTesting] = useState(false);
  // Only the latest count may show: the audience can change between two asks.
  const reachRequest = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  // Nested drag events fire on every child; count them so leaving a child
  // doesn't clear the highlight while the pointer is still over the zone.
  const dragDepth = useRef(0);
  // Saved files the author took off while editing. They're deleted from
  // storage only once the edit saves, so Cancel leaves the post intact.
  const removedSaved = useRef<AnnouncementAttachment[]>([]);

  // Each time it opens, start from a blank post, or the post being edited.
  useEffect(() => {
    if (!open) return;
    removedSaved.current = [];
    setReviewing(false);
    setDraft(editing ? draftFrom(editing) : emptyDraft(audiences[0]));
  }, [open, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    setUploading((n) => n + list.length);
    await Promise.all(
      list.map(async (file) => {
        try {
          const attachment = await uploadAttachment(file);
          setDraft((d) => ({ ...d, attachments: [...d.attachments, attachment] }));
        } catch (err: any) {
          toast.error(err?.message ?? `Could not upload ${file.name}`);
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (e.dataTransfer.files?.length) void addFiles(e.dataTransfer.files);
  };

  const removeAttachment = (attachment: AnnouncementAttachment) => {
    setDraft((d) => ({
      ...d,
      attachments: d.attachments.filter((a) => a.id !== attachment.id),
    }));
    // Uploads made in this dialog are cleaned up now; a file already saved on
    // the post is left alone until the edit saves.
    if (editing?.attachments?.some((a) => a.id === attachment.id)) {
      removedSaved.current.push(attachment);
    } else {
      void removeAttachmentFile(attachment);
    }
  };

  const changed = !editing
    || draft.title.trim() !== editing.title
    || draft.body.trim() !== editing.body
    || draft.attachments.map((a) => a.id).join('|')
      !== (editing.attachments ?? []).map((a) => a.id).join('|');

  const canSave =
    draft.title.trim().length > 0 &&
    draft.body.trim().length > 0 &&
    uploading === 0 &&
    changed &&
    !saving;

  const toEveryone = !draft.disciplineId;

  const loadReach = async () => {
    const request = ++reachRequest.current;
    setReach(null);
    setReachFailed(false);
    try {
      const counted = await fetchReview(draft);
      if (request === reachRequest.current) setReach(counted);
    } catch {
      if (request === reachRequest.current) setReachFailed(true);
    }
  };

  const openReview = () => {
    if (!canSave) return;
    setTyped('');
    setReviewing(true);
    if (live) void loadReach();
    // A post that stays in this browser reaches nobody.
    else setReach(NOBODY);
  };

  const sendTest = async () => {
    setTesting(true);
    try {
      toast.success(`Test sent to ${await sendAnnouncementTest(draft)}`);
    } catch (err: any) {
      toast.error(err?.message ?? 'Couldn’t send the test. Try again.');
    } finally {
      setTesting(false);
    }
  };

  const canPost = canSave && reach !== null && (!toEveryone || typedOut(typed, draft.title));

  const handleSave = async () => {
    if (editing ? !canSave : !canPost) return;
    setSaving(true);
    try {
      if (editing) {
        await edit(editing.id, {
          title: draft.title,
          body: draft.body,
          attachments: draft.attachments,
        });
        const removed = removedSaved.current;
        removedSaved.current = [];
        removed.forEach((a) => void removeAttachmentFile(a).catch(() => {}));
        toast.success('Changes saved');
      } else {
        await create(draft);
        toast.success(live ? 'Announcement posted' : 'Posted to this browser only');
      }
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message ?? 'Could not save announcement');
    } finally {
      setSaving(false);
    }
  };

  // A click outside or Escape is easily a slip, so with something written only Cancel and the X close it.
  const started = editing ? changed : draft.title.trim() !== '' || draft.body.trim() !== '' || draft.attachments.length > 0 || uploading > 0;
  const keep = (e: Event) => {
    if (started || saving) e.preventDefault();
  };
  const close = (next: boolean) => {
    if (next || saving) return;
    // Files uploaded for a post that is given up don't stay in storage.
    draft.attachments.filter((a) => !editing?.attachments?.some((x) => x.id === a.id)).forEach((a) => void removeAttachmentFile(a).catch(() => {}));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto" onInteractOutside={keep} onEscapeKeyDown={keep}>
        <DialogHeader>
          <DialogTitle className="font-display">
            {editing ? 'Edit announcement' : reviewing ? 'Review announcement' : 'New announcement'}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? 'Readers see the new version in the same spot, marked "edited". Nobody gets a new notification.'
              : reviewing
                ? 'Check the wording and who gets it.'
              : live
                ? "You'll review the post and see how many people get it before it goes out."
                : 'This post will stay in this browser.'}
          </DialogDescription>
        </DialogHeader>

        {!live && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {configured
                ? "Local bypass sign-in has no credentials to publish with. Sign in with a real organizer account to post to everyone; uploads stay in memory until then."
                : 'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to publish to other devices. Uploaded files are previewed from memory and won\'t persist.'}
            </span>
          </div>
        )}

        {reviewing ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-secondary/40 p-4 text-sm" aria-live="polite">
              {reachFailed ? (
                <div className="flex items-center justify-between gap-3">
                  <span>Couldn&rsquo;t check how many people this goes to.</span>
                  <Button variant="outline" size="sm" onClick={() => void loadReach()}>Try again</Button>
                </div>
              ) : !reach ? (
                <p>Checking how many people this goes to…</p>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-base font-semibold">
                    {reach.emails === 0 ? 'This won’t email anyone' : `This will email ${peopleCount(reach.emails)}`}
                  </p>
                  {reach.people > 0 && (
                    <>
                      <p>
                        {reach.phones === 0
                          ? 'It won’t send a phone notification to anyone, because nobody it goes to has them set up yet.'
                          : `${peopleCount(reach.phones)} will get a phone notification right away. That can’t be taken back.`}
                      </p>
                      <p>{peopleCount(reach.people)} will see it in the app and on the website.</p>
                    </>
                  )}
                  {reach.emails > 0 && (
                    <p>
                      The email goes out about 2 minutes after you post. Until then you can still{' '}
                      {profile?.role === 'admin' ? 'edit or delete' : 'edit'} the post.
                    </p>
                  )}
                </div>
              )}
            </div>

            {reach && reach.people > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">The phone notification</h3>
                <PushPreview title={reach.pushTitle} body={reach.pushBody} />
              </section>
            )}

            {reach && reach.emails > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">The email</h3>
                <p className="break-words text-xs text-muted-foreground">
                  Subject: {reach.subject}
                  <br />
                  Each person sees their own first name.
                </p>
                {/* An empty sandbox: no scripts, forms, new windows or access to this page. */}
                <iframe
                  title="Email preview"
                  sandbox=""
                  srcDoc={previewDocument(reach.html)}
                  className="block h-[45vh] min-h-[300px] w-full rounded-lg border border-border bg-white"
                />
                <Button variant="outline" size="sm" disabled={testing} onClick={() => void sendTest()}>
                  {testing ? 'Sending a test…' : 'Email me a test'}
                </Button>
                <h3 className="pt-2 text-sm font-semibold">In the app and on the website</h3>
              </section>
            )}

            <article className="space-y-2">
              <h3 className="break-words font-display text-xl">{draft.title.trim()}</h3>
              <p className="text-xs text-muted-foreground">
                To {toEveryone ? 'everyone' : draft.audience}{draft.pinned ? ' · Pinned to top' : ''}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">{draft.body.trim()}</p>
              {draft.attachments.map((a) => (
                <div key={a.id} className="flex items-center gap-3">
                  <AttachmentPreview attachment={a} size="thumb" />
                  <span className="min-w-0 truncate text-[13px]">{a.title}</span>
                </div>
              ))}
            </article>

            {toEveryone && (
              <div className="space-y-1.5">
                <Label htmlFor="announcement-confirm">Type the subject to confirm</Label>
                <p id="announcement-confirm-text" className="select-none break-words text-sm font-semibold">
                  {draft.title.trim()}
                </p>
                <Input
                  id="announcement-confirm"
                  aria-describedby="announcement-confirm-text"
                  value={typed}
                  autoComplete="off"
                  onChange={(e) => setTyped(e.target.value)}
                  onPaste={(e) => e.preventDefault()}
                />
              </div>
            )}
          </div>
        ) : (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="announcement-title">Subject</Label>
            <Input
              id="announcement-title"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Track sign-ups close Friday"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="announcement-body">Message</Label>
            <Textarea
              id="announcement-body"
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              placeholder="Share the details everyone needs…"
              className="min-h-[120px]"
            />
          </div>

          {editing ? (
            <p className="text-xs text-muted-foreground">
              Sent to <span className="font-medium text-foreground">{editing.audience}</span>
              {editing.pinned ? ', pinned' : ''}. The audience stays as posted.
            </p>
          ) : (
          <>
          <div className="space-y-1.5">
            <Label htmlFor="announcement-audience">Audience</Label>
            <Select
              value={audiences.find((a) => a.label === draft.audience)?.value ?? audiences[0]?.value}
              onValueChange={(v) => {
                const picked = audiences.find((a) => a.value === v);
                setDraft({ ...draft, audience: picked?.label ?? 'Everyone', disciplineId: v === 'everyone' ? undefined : v });
              }}
            >
              <SelectTrigger id="announcement-audience">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {audiences.map((a) => (
                  <SelectItem key={a.value} value={a.value}>
                    {a.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border/70 bg-secondary/30 px-3 py-2.5">
            <div>
              <Label htmlFor="announcement-pinned" className="text-sm">
                Pin to top
              </Label>
              <p className="text-xs text-muted-foreground">
                Pinned posts stay at the top of Announcements.
              </p>
            </div>
            <Switch
              id="announcement-pinned"
              checked={draft.pinned}
              onCheckedChange={(pinned) => setDraft({ ...draft, pinned })}
            />
          </div>
          </>
          )}

          {/* Attachments */}
          <div className="space-y-2">
            <Label>Photos and files</Label>

            <div
              onDragEnter={(e) => {
                e.preventDefault();
                dragDepth.current += 1;
                setDragging(true);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDragLeave={() => {
                dragDepth.current -= 1;
                if (dragDepth.current <= 0) setDragging(false);
              }}
              onDrop={handleDrop}
              onClick={() => fileInput.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) =>
                (e.key === 'Enter' || e.key === ' ') && fileInput.current?.click()
              }
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-6 text-center transition-colors',
                dragging
                  ? 'border-emerald-glow bg-emerald/10'
                  : 'border-border hover:border-emerald-glow/50 hover:bg-accent/30',
              )}
            >
              <UploadCloud
                className={cn(
                  'h-6 w-6',
                  dragging ? 'text-emerald-glow' : 'text-muted-foreground',
                )}
              />
              <p className="text-sm font-medium">
                {dragging ? 'Drop to attach' : 'Drag files here, or click to browse'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Images, video, audio, PDFs and documents · up to 10 MB each
              </p>
              <input
                ref={fileInput}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files) void addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            {uploading > 0 && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                Uploading {uploading} file{uploading === 1 ? '' : 's'}…
              </div>
            )}

            {draft.attachments.length > 0 && (
              <ul className="space-y-2">
                {draft.attachments.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center gap-3 rounded-lg border border-border/70 bg-secondary/40 p-2"
                  >
                    <AttachmentPreview attachment={a} size="thumb" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{a.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {a.type}
                        {formatBytes(a.bytes) ? ` · ${formatBytes(a.bytes)}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(a)}
                      aria-label={`Remove ${a.title}`}
                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        )}

        <DialogFooter>
          {reviewing ? (
            <Button variant="outline" onClick={() => setReviewing(false)} disabled={saving}>
              Keep editing
            </Button>
          ) : (
            <Button variant="outline" disabled={saving} onClick={() => close(false)}>
              Cancel
            </Button>
          )}
          {editing || reviewing ? (
            <Button onClick={handleSave} disabled={editing ? !canSave : !canPost}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Save changes' : `Post to ${toEveryone ? 'everyone' : draft.audience}`}
            </Button>
          ) : (
            <Button onClick={openReview} disabled={!canSave}>
              Review
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
