// Admin → Send a notification: an email from pasted HTML, a push, or both, to
// everyone. Sending is only on the preview step, so nothing goes out unseen.
// The app's SendNotificationScreen.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import PageHeader from '../components/PageHeader';
import { AlertTriangle } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '../context/AuthContext';
import { useRequireRole } from '../hooks/useRequireProfile';
import {
  confirmText, draftBody, draftProblem, fillName, hasEmail, hasPush, peopleCount, previewDocument, pushPreviewBody,
  recordSummary, renderEmail, typedOut, type BroadcastChannel, type BroadcastDraft, type BroadcastRecord, type BroadcastStatus,
} from '../models/broadcast';
import { fetchBroadcastStatus, finishBroadcast, sendBroadcast, sendTestEmail } from '../services/broadcast';

const EMPTY: BroadcastDraft = { channel: 'email', subject: '', html: '', pushTitle: '', pushBody: '' };
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function PushPreview({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex max-w-sm items-center gap-3 rounded-2xl bg-muted p-3" aria-label="Push preview" role="group">
      <img src="/favicon-dragon.png" alt="" className="h-10 w-10 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 min-w-0 flex-1 break-words text-sm font-semibold">{title.trim() || 'Title'}</p>
          <span className="text-xs text-muted-foreground">now</span>
        </div>
        <p className="line-clamp-4 break-words text-sm">{pushPreviewBody(body) || 'Message'}</p>
      </div>
    </div>
  );
}

function ConfirmDialog({ open, onOpenChange, what, label, text, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  what: string;
  /** "subject" or "title". */
  label: string;
  /** What has to be typed out. */
  text: string;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState('');
  const matches = typedOut(typed, text);
  useEffect(() => { if (!open) setTyped(''); }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Send to everyone?</DialogTitle>
          <DialogDescription>{what} It can&rsquo;t be taken back.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (matches) onConfirm(); }}>
          <div className="space-y-2">
            <Label htmlFor="send-confirm">Type the {label} to confirm</Label>
            <p id="send-confirm-text" className="select-none break-words text-sm font-semibold">{text}</p>
            <Input
              id="send-confirm"
              aria-describedby="send-confirm-text"
              autoComplete="off"
              autoFocus
              value={typed}
              // Typed by hand on purpose: pasting would skip the re-read.
              onPaste={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={!matches}>Send</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function SendNotificationPage() {
  const { ready, redirect } = useRequireRole(['admin']);
  const { profile } = useAuth();
  const name = String(profile?.name ?? '');
  const [status, setStatus] = useState<BroadcastStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  /** The checked draft being previewed; null while writing. */
  const [preview, setPreview] = useState<BroadcastDraft | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<'test' | 'send' | null>(null);
  const [finishing, setFinishing] = useState<string | null>(null);
  // The same content keeps its id, so sending again after a lost connection
  // can't email anyone twice.
  const sendId = useRef({ id: '', content: '' });

  const load = useCallback(() => {
    setLoadError(null);
    fetchBroadcastStatus().then(setStatus).catch((e) => setLoadError(message(e)));
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  if (redirect) return <Navigate to={redirect} replace />;
  if (!ready) return <div className="mx-auto max-w-3xl space-y-4 px-6 py-16"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full rounded-2xl" /></div>;

  const set = (part: Partial<BroadcastDraft>) => { setDraft((d) => ({ ...d, ...part })); setProblem(null); };

  const openPreview = () => {
    const clean: BroadcastDraft = {
      channel: draft.channel,
      subject: draft.subject.trim(),
      html: draft.html.trim(),
      pushTitle: draft.pushTitle.trim(),
      pushBody: draft.pushBody.trim(),
    };
    const wrong = draftProblem(clean);
    setProblem(wrong);
    if (wrong) return;
    const content = JSON.stringify(draftBody(clean));
    if (sendId.current.content !== content) sendId.current = { id: crypto.randomUUID(), content };
    setPreview(clean);
    window.scrollTo(0, 0);
  };

  const backToWriting = () => { setPreview(null); load(); };

  const sendTest = async () => {
    if (!preview) return;
    setBusy('test');
    try {
      toast.success(`Test sent to ${await sendTestEmail(preview)}`);
    } catch (e) {
      toast.error(message(e));
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    if (!preview || busy) return;
    setConfirming(false);
    setBusy('send');
    try {
      const record = await sendBroadcast(sendId.current.id, preview);
      toast.success(recordSummary(record));
      sendId.current = { id: '', content: '' };
      setDraft({ ...EMPTY, channel: preview.channel });
      backToWriting();
    } catch (e) {
      toast.error(message(e));
    } finally {
      setBusy(null);
    }
  };

  const finish = async (record: BroadcastRecord) => {
    setFinishing(record.id);
    try {
      toast.success(recordSummary(await finishBroadcast(record.id)));
    } catch (e) {
      toast.error(message(e));
    } finally {
      setFinishing(null);
      load();
    }
  };

  const people = peopleCount(status?.emailCount ?? 0);
  const pushBlocked = preview != null && hasPush(preview.channel) && !status?.pushEnabled;

  return (
    <AppShell>
      <PageHeader label="Organizer" title={preview ? 'Preview' : 'Send a notification'} />
      <div className="mx-auto max-w-3xl space-y-6">
        <p className="flex gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm font-bold">
          <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
          CAUTION: NOTIFICATIONS FROM THIS PAGE CAN BE SENT TO ANYONE IN THE APP. ONCE SENT, THEY CAN&rsquo;T BE TAKEN BACK.
        </p>

        {loadError && (
          <div role="alert" className="space-y-3 text-sm">
            <p className="text-destructive">{loadError}</p>
            <Button variant="outline" onClick={load}>Try again</Button>
          </div>
        )}
        {!loadError && status == null && <Skeleton className="h-64 w-full rounded-2xl" />}

        {status && preview && (
          <>
            {hasPush(preview.channel) && (
              <PushPreview title={fillName(preview.pushTitle, name)} body={fillName(preview.pushBody, name)} />
            )}
            {hasEmail(preview.channel) && (
              <section className="overflow-hidden rounded-xl border border-border">
                <div className="border-b border-border p-4">
                  <h2 className="break-words text-lg font-semibold">{fillName(preview.subject, name)}</h2>
                  <p className="text-sm text-muted-foreground">Emerald Summit &rsquo;27 App to {people}</p>
                </div>
                {/* An empty sandbox: no scripts, forms, new windows or access to this page. */}
                <iframe
                  title="Email preview"
                  sandbox=""
                  srcDoc={previewDocument(renderEmail(preview.html, name))}
                  className="block h-[65vh] min-h-[360px] w-full bg-white"
                />
              </section>
            )}
            {pushBlocked && (
              <p className="text-sm text-muted-foreground">
                Push notifications are off for now.{preview.channel === 'both' && ' To send the email by itself, go back and choose Email.'}
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" disabled={busy != null} onClick={backToWriting}>Back to editing</Button>
              <span className="flex-1" />
              {hasEmail(preview.channel) && (
                <Button variant="outline" disabled={busy != null} onClick={() => void sendTest()}>
                  {busy === 'test' ? 'Sending a test…' : 'Email me a test'}
                </Button>
              )}
              <Button disabled={busy != null || pushBlocked} onClick={() => setConfirming(true)}>
                {busy === 'send' ? 'Sending…' : 'Send to everyone'}
              </Button>
            </div>
            <ConfirmDialog
              open={confirming}
              onOpenChange={setConfirming}
              what={{
                email: `This emails ${people} now.`,
                push: 'This sends a push to everyone now.',
                both: `This emails ${people} and sends a push to everyone now.`,
              }[preview.channel]}
              label={hasEmail(preview.channel) ? 'subject' : 'title'}
              text={confirmText(preview)}
              onConfirm={() => void send()}
            />
          </>
        )}

        {status && !preview && (
          <>
            <Tabs value={draft.channel} onValueChange={(v) => set({ channel: v as BroadcastChannel })}>
              <TabsList aria-label="How to send it">
                <TabsTrigger value="email">Email</TabsTrigger>
                <TabsTrigger value="push">Push</TabsTrigger>
                <TabsTrigger value="both">Both</TabsTrigger>
              </TabsList>
            </Tabs>
            {hasEmail(draft.channel) && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-subject">Email subject</Label>
                  <Input id="email-subject" maxLength={200} value={draft.subject} onChange={(e) => set({ subject: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email-html">Email HTML</Label>
                  <Textarea
                    id="email-html"
                    rows={14}
                    spellCheck={false}
                    placeholder="Paste the HTML here"
                    className="font-mono md:text-[13px]"
                    aria-describedby="email-html-note"
                    value={draft.html}
                    onChange={(e) => set({ html: e.target.value })}
                  />
                  <p id="email-html-note" className="text-[13px] text-muted-foreground">
                    {'{first name}'} becomes each person&rsquo;s first name. The Summit email design and an Unsubscribe link are added, unless you paste a whole page that has its own.
                  </p>
                </div>
              </div>
            )}
            {hasPush(draft.channel) && (
              <div className="space-y-4">
                {!status.pushEnabled && (
                  <p className="text-sm text-muted-foreground">
                    Push notifications are off for now. You can write one and see it, but you can&rsquo;t send it.
                  </p>
                )}
                <div className="space-y-2">
                  <Label htmlFor="push-title">Push title</Label>
                  <Input id="push-title" maxLength={100} value={draft.pushTitle} onChange={(e) => set({ pushTitle: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="push-body">Push message</Label>
                  <Textarea
                    id="push-body"
                    rows={3}
                    maxLength={1000}
                    aria-describedby="push-body-note"
                    value={draft.pushBody}
                    onChange={(e) => set({ pushBody: e.target.value })}
                  />
                  <p id="push-body-note" className="text-[13px] text-muted-foreground">
                    Plain text and emoji only. Keep it to a sentence or two. It goes to phones with the app.
                  </p>
                </div>
                <PushPreview title={fillName(draft.pushTitle, name)} body={fillName(draft.pushBody, name)} />
              </div>
            )}
            {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
            <Button onClick={openPreview}>Preview</Button>

            {status.history.length > 0 && (
              <section>
                <h2 className="text-lg font-semibold">Sent</h2>
                <ul className="mt-2 divide-y divide-border">
                  {status.history.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-medium">{r.subject ?? r.pushTitle ?? 'Notification'}</p>
                        <p className="text-[13px] text-muted-foreground">
                          {[new Date(r.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), r.senderName].filter(Boolean).join(', ')}
                        </p>
                        <p className="text-[13px] text-muted-foreground">{recordSummary(r)}</p>
                      </div>
                      {r.waiting > 0 && (
                        <Button variant="outline" size="sm" disabled={finishing != null} onClick={() => void finish(r)}>
                          {finishing === r.id ? 'Sending…' : 'Finish sending'}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
