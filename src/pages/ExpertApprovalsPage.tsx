// Expert verification for admins. Every expert in the app has ticked that they
// submitted BeAMentor, so there are two tabs: not verified and verified.
// Under Not verified, "No BeAMentor yet" lists the experts who finished their
// profile and stopped at that step (fetch_expert_requests: still pending,
// since ticking the box approves them). There is nothing to verify yet, so
// those cards only say who they are and how to reach them.
//
// An admin checks two things, separately (since Dec 20, 2026):
// - Verify: their profile and details look legit. Verify and Decline call
//   review_expert, which refuses anyone but an admin; verifying sends the
//   expert a notice that says it is not their BeAMentor clearance (app repo
//   expert_beamentor.sql, notice words in expert_beamentor_cleared.sql).
// - BeAMentor cleared: a tick only for the organizers' own tracking, on and
//   off, with no notice and nothing the expert sees (set_beamentor_cleared,
//   expert_beamentor_cleared.sql). Hidden until that SQL runs.
// Until expert_beamentor.sql runs, the page falls back to the old pending
// list (fetch_expert_requests).
//
// Edit profile lets an admin fix anything an expert filled in (name, photo,
// title, company, expertise, bio, phone, LinkedIn) before verifying, since
// verifying is what puts them on the public experts page, track pages and
// discipline pages (app repo admin_edit_expert.sql). Only admins change an
// expert's name (experts cannot: expert_name_lock.sql); the email is read-only.
//
// Each card lists the tracks the expert serves in (picked at sign-up or on
// track pages), and Edit tracks lets an admin add, remove or move them
// (ExpertTracksDialog, app repo expert_tracks_admin.sql).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import PageHeader from '../components/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import ProfileFieldInput from '../components/ProfileFieldInput';
import ExpertLinkedInChoice from '../components/ExpertLinkedInChoice';
import { onboardingFields } from '../models/profileFields';
import { linkedInAnswers, linkedInProblem } from '../models/expertLinkedIn';
import { CalendarDays, Check, CheckCircle2, Clock, Loader2, Mail, Pencil, Phone, UserRound } from '@/components/icons';
import ExpertTracksDialog from '../components/ExpertTracksDialog';
import { disciplineByName } from '../models/disciplines';
import { trackTimeLabel } from '../models/expertTracks';
import { MOCK_SESSIONS } from '../models/sessions';
import { useSummitContent } from '../services/summitContent';
import ExpertPhotoInput from '../components/ExpertPhotoInput';
import LinkedInIcon from '../components/LinkedInIcon';
import { useRequireRole } from '../hooks/useRequireProfile';
import { useAuth } from '../context/AuthContext';
import { formatDeadline } from '../models/registration';
import { removeOtherExpertPhotos } from '../services/auth';
import {
  ADMIN_EXPERT_KEYS, editExpert, fetchExpertDashboard, fetchExpertRequests, fetchExpertTracks, markExpertQueueSeen,
  reviewExpert, setBeamentorCleared, type ExpertDashboardRow, type ExpertRequest, type ExpertStage, type ExpertTrackRef,
} from '../services/organizer';
import { cn } from '@/lib/utils';

const TABS: { stage: ExpertStage; label: string; empty: string }[] = [
  { stage: 'not_verified', label: 'Not verified', empty: 'Every expert who submitted BeAMentor is verified.' },
  { stage: 'verified', label: 'Verified', empty: 'No experts verified yet.' },
];

const when = (iso: string | null) => (iso ? formatDeadline(new Date(iso)) : null);

/** The old pending list, shaped like the dashboard, for before the SQL runs. */
async function loadExperts(): Promise<ExpertDashboardRow[]> {
  try {
    return await fetchExpertDashboard();
  } catch {
    const old = await fetchExpertRequests();
    return old.map((r) => ({
      ...r, title: null, company: null, photoUrl: null, linkedInVisible: null, linkedInUrl: null, stage: 'not_verified' as const,
      beamentorSubmittedAt: null, verifiedAt: null, verifiedByName: null,
    }));
  }
}

export default function ExpertApprovalsPage() {
  const { ready, redirect } = useRequireRole(['admin']);
  const { refreshProfile } = useAuth();
  const [experts, setExperts] = useState<ExpertDashboardRow[] | null>(null);
  const [pending, setPending] = useState<ExpertRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<ExpertStage>('not_verified');
  const [declining, setDeclining] = useState<ExpertDashboardRow | null>(null);
  const [editing, setEditing] = useState<ExpertDashboardRow | null>(null);
  const [editingTracks, setEditingTracks] = useState<ExpertDashboardRow | null>(null);
  // Each expert's tracks; null until loaded. Saving the tracks dialog replaces an
  // expert's whole list, so it can't be opened without knowing what is on it.
  const [tracks, setTracks] = useState<Record<string, ExpertTrackRef[]> | null>(null);
  const [tracksError, setTracksError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  useSummitContent();

  const loadTracks = useCallback(() => {
    setTracksError(false);
    fetchExpertTracks().then(setTracks).catch(() => setTracksError(true));
  }, []);
  const load = useCallback(() => {
    setError(null);
    loadExperts().then(setExperts).catch(() => setError("Couldn't load the experts."));
    fetchExpertRequests().then(setPending).catch(() => setPending([]));
    loadTracks();
  }, [loadTracks]);
  useEffect(() => {
    if (!ready) return;
    load();
    // Opening the page clears the admin's badge, like opening Profile in the app.
    void markExpertQueueSeen().then(() => refreshProfile()).catch(() => {});
  }, [ready, load]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => {
    const c: Record<ExpertStage, number> = { not_verified: 0, verified: 0 };
    for (const e of experts ?? []) c[e.stage] += 1;
    return c;
  }, [experts]);

  if (redirect) return <Navigate to={redirect} replace />;
  if (!ready) return <div className="mx-auto max-w-3xl space-y-4 px-6 py-16"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full rounded-2xl" /></div>;

  const review = async (r: ExpertDashboardRow, approve: boolean) => {
    setDeclining(null);
    setBusy(r.userId);
    const name = r.fullName || r.email;
    try {
      const done = await reviewExpert(r.userId, approve);
      if (!done) {
        toast(`${name} was already reviewed or changed roles.`);
        load();
      } else if (approve) {
        setExperts((list) => list?.map((x) => x.userId === r.userId
          ? { ...x, stage: 'verified', verifiedAt: new Date().toISOString(), verifiedByName: 'you' }
          : x) ?? list);
        toast(`Verified ${name}. They've been notified.`);
      } else {
        setExperts((list) => list?.filter((x) => x.userId !== r.userId) ?? list);
        toast(`Declined ${name}.`);
      }
    } catch {
      toast.error("Couldn't save that. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const setCleared = async (r: ExpertDashboardRow, cleared: boolean) => {
    setBusy(r.userId);
    const name = r.fullName || r.email;
    try {
      if (!(await setBeamentorCleared(r.userId, cleared))) {
        toast(`${name} is no longer an expert.`);
        load();
        return;
      }
      setExperts((list) => list?.map((x) => x.userId === r.userId
        ? { ...x, clearedAt: cleared ? new Date().toISOString() : null, clearedByName: cleared ? 'you' : null }
        : x) ?? list);
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      toast.error(/set_beamentor_cleared/.test(message)
        ? 'The BeAMentor cleared tick is not switched on yet. The database update for it needs to run first.'
        : "Couldn't save that. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const saved = (r: ExpertDashboardRow) => {
    setExperts((list) => list?.map((x) => (x.userId === r.userId ? r : x)) ?? list);
    setEditing(null);
  };

  const shown = (experts ?? []).filter((e) => e.stage === tab);
  const current = TABS.find((t) => t.stage === tab)!;
  // Not anyone already on a card (the old pending list is the same people).
  const noBeamentor = tab === 'not_verified' && experts != null && !error
    ? pending.filter((p) => !experts.some((e) => e.userId === p.userId))
    : [];

  return (
    <AppShell>
      <PageHeader label="Organizer" title="Expert verification" />
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="space-y-1.5 text-sm text-muted-foreground">
          <p>Experts get into the app by ticking that they submitted BeAMentor. There are two separate checks:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <span className="font-medium text-foreground">Verify</span> when their profile and details look legit. It puts them
              on the Experts, track and discipline pages, and they get a notification that their profile is verified. It tells them
              this is not their BeAMentor clearance.
            </li>
            <li>
              Tick <span className="font-medium text-foreground">BeAMentor cleared</span> when BeAMentor shows EHS in their My
              Activities with a clearance level. It is only for organizers to keep track: they are not told, and nothing changes for them.
            </li>
          </ul>
        </div>

        <div role="tablist" aria-label="Experts" className="flex gap-1 rounded-xl bg-muted p-1">
          {TABS.map((t) => (
            <button
              key={t.stage}
              type="button"
              role="tab"
              aria-selected={tab === t.stage}
              onClick={() => setTab(t.stage)}
              className={cn(
                'flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                tab === t.stage ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}{experts != null && <span className="ml-1.5 text-xs text-muted-foreground">{counts[t.stage]}</span>}
            </button>
          ))}
        </div>

        {tracksError && !error && (
          <div className="space-y-2 text-sm"><p role="alert" className="text-destructive">Couldn't load the experts' tracks, so they can't be edited yet.</p><Button variant="outline" size="sm" onClick={loadTracks}>Try again</Button></div>
        )}
        {error ? (
          <div className="space-y-2 text-sm"><p role="alert" className="text-destructive">{error}</p><Button variant="outline" size="sm" onClick={load}>Try again</Button></div>
        ) : experts == null ? (
          <Skeleton className="h-32 w-full" />
        ) : shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{current.empty}</p>
        ) : shown.map((r) => (
          <article key={r.userId} className="rounded-2xl border border-border p-4">
            <div className="flex gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary/60">
                <UserRound className="h-6 w-6 text-muted-foreground [&:not(:only-child)]:hidden" />
                {/* A photo that is gone leaves the icon. */}
                {r.photoUrl && <img src={r.photoUrl} alt="" className="h-full w-full object-cover" onError={(e) => e.currentTarget.remove()} />}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{r.fullName || 'No name given'}</h2>
                {(r.title || r.company) && <p className="text-sm">{[r.title, r.company].filter(Boolean).join(' · ')}</p>}
                {r.expertise && <p className="text-sm text-emerald">{r.expertise}</p>}
                {r.bio && <p className="mt-1.5 text-sm">"{r.bio}"</p>}
                <p className="mt-1.5 flex items-center gap-2 text-sm"><Mail className="h-4 w-4 text-muted-foreground" /> {r.email}</p>
                {r.phone && <p className="mt-1 flex items-center gap-2 text-sm"><Phone className="h-4 w-4 text-muted-foreground" /> {r.phone}</p>}
                {r.linkedInVisible === 'yes' && r.linkedInUrl && (
                  <p className="mt-1 flex min-w-0 items-center gap-2 text-sm">
                    <LinkedInIcon size={16} />
                    <a href={r.linkedInUrl} target="_blank" rel="noopener noreferrer" className="truncate text-emerald hover:underline">
                      {r.linkedInUrl.replace(/^https:\/\/(www\.)?/, '')}
                    </a>
                  </p>
                )}
                <StageLine row={r} />
                {r.clearedAt !== undefined && (
                  <ClearedTick row={r} disabled={busy === r.userId} onChange={(v) => void setCleared(r, v)} />
                )}
                {tracks && <TrackList tracks={tracks[r.userId] ?? []} />}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" disabled={busy === r.userId} onClick={() => setEditing(r)} className="gap-1.5">
                <Pencil className="h-4 w-4" /> Edit profile
              </Button>
              <Button variant="ghost" disabled={busy === r.userId || tracks == null} onClick={() => setEditingTracks(r)} className="mr-auto gap-1.5">
                <CalendarDays className="h-4 w-4" /> Edit tracks
              </Button>
              {r.stage !== 'verified' && (
                <>
                  <Button variant="outline" disabled={busy === r.userId} onClick={() => setDeclining(r)}>Decline</Button>
                  <Button disabled={busy === r.userId} onClick={() => void review(r, true)} className="bg-emerald text-white hover:bg-emerald-deep"><Check className="h-4 w-4" /> Verify</Button>
                </>
              )}
            </div>
          </article>
        ))}

        {noBeamentor.length > 0 && <NoBeamentorYet experts={noBeamentor} />}
      </div>
      {editing && <EditExpertDialog row={editing} onClose={() => setEditing(null)} onSaved={saved} />}
      {editingTracks && tracks && (
        <ExpertTracksDialog
          userId={editingTracks.userId}
          name={editingTracks.fullName || editingTracks.email}
          trackIds={(tracks[editingTracks.userId] ?? []).map((t) => t.id)}
          onClose={() => setEditingTracks(null)}
          onSaved={(ids) => {
            const userId = editingTracks.userId;
            setTracks((all) => ({
              ...(all ?? {}),
              [userId]: ids.map((id) => ({ id, title: MOCK_SESSIONS.find((s) => s.id === id)?.title ?? '' })),
            }));
            setEditingTracks(null);
          }}
        />
      )}
      <Dialog open={declining != null} onOpenChange={(o) => !o && setDeclining(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Decline {declining?.fullName || declining?.email}?</DialogTitle>
            <DialogDescription>
              Their account becomes a participant account, and any tracks they signed up for as an expert are removed. They'll see a note saying their expert request was not approved.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclining(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => declining && void review(declining, false)}>Decline</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

/** Experts who stopped at the BeAMentor step, so an organizer can follow up. */
function NoBeamentorYet({ experts }: { experts: ExpertRequest[] }) {
  return (
    <section aria-labelledby="no-beamentor" className="space-y-3 pt-4">
      <div>
        <h2 id="no-beamentor" className="font-semibold">
          No BeAMentor yet<span className="ml-1.5 text-xs font-medium text-muted-foreground">{experts.length}</span>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          They finished their profile but have not ticked that they submitted BeAMentor. They cannot pick tracks until they do.
        </p>
      </div>
      {experts.map((r) => (
        <article key={r.userId} className="rounded-2xl border border-dashed border-border p-4">
          <h3 className="font-semibold">{r.fullName || 'No name given'}</h3>
          {r.expertise && <p className="text-sm text-emerald">{r.expertise}</p>}
          <p className="mt-1.5 flex min-w-0 items-center gap-2 text-sm">
            <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
            <a href={`mailto:${r.email}`} className="truncate hover:underline">{r.email}</a>
          </p>
          {r.phone && <p className="mt-1 flex items-center gap-2 text-sm"><Phone className="h-4 w-4 text-muted-foreground" /> {r.phone}</p>}
          {r.requestedAt && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="h-3.5 w-3.5" /> Signed up {when(r.requestedAt)}</p>
          )}
        </article>
      ))}
    </section>
  );
}

/** Edit's fields, from the expert sign-up questions, worded for the admin. */
const EDIT_FIELDS = onboardingFields('expert')
  .filter((f) => f.key !== 'bio')
  .map((f) => ({ ...f, label: f.label.replace(/ \(optional\)$/, ''), required: false, helper: undefined }));

function EditExpertDialog({ row, onClose, onSaved }: {
  row: ExpertDashboardRow;
  onClose: () => void;
  onSaved: (row: ExpertDashboardRow) => void;
}) {
  const start = useMemo(() => ({
    title: row.title ?? '', company: row.company ?? '', expertise: row.expertise ?? '', bio: row.bio ?? '',
    phone: row.phone ?? '', photo_url: row.photoUrl ?? '',
    linkedin_visible: row.linkedInVisible ?? '', linkedin_url: row.linkedInUrl ?? '',
  }), [row]);
  const [name, setName] = useState(row.fullName);
  const [answers, setAnswers] = useState<Record<string, string>>(start);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const shownName = row.fullName || row.email;
  const set = (key: string, value: string) => setAnswers((a) => ({ ...a, [key]: value }));
  const changed = name.trim() !== row.fullName
    || ADMIN_EXPERT_KEYS.some((k) => (answers[k] ?? '').trim() !== (start[k] ?? ''));

  const save = async () => {
    if (!name.trim()) return void toast.error('Name is required.');
    const linkedInError = linkedInProblem(answers, { mustChoose: false });
    if (linkedInError) return void toast.error(linkedInError);
    const details = { ...answers, ...linkedInAnswers(answers) };
    setSaving(true);
    try {
      if (!(await editExpert(row.userId, name, details))) {
        toast(`${shownName} is no longer an expert.`);
        onClose();
        return;
      }
      void removeOtherExpertPhotos(row.userId, details.photo_url || null);
      toast(`Saved ${name.trim()}'s profile.`);
      const value = (k: string) => (details[k] ?? '').trim() || null;
      onSaved({
        ...row, fullName: name.trim(), title: value('title'), company: value('company'), expertise: value('expertise'),
        bio: value('bio'), phone: value('phone'), photoUrl: value('photo_url'),
        linkedInVisible: value('linkedin_visible'), linkedInUrl: value('linkedin_url'),
      });
    } catch (e) {
      // Before admin_edit_expert.sql runs, the function is not there.
      const message = e instanceof Error ? e.message : '';
      toast.error(/admin_edit_expert/.test(message)
        ? 'Editing experts is not switched on yet. The database update for it needs to run first.'
        : "Couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit {shownName}</DialogTitle>
          <DialogDescription>
            {row.stage === 'verified'
              ? 'This is what the experts page and their track and discipline pages show.'
              : 'Once you verify them, this is what the experts page and their track and discipline pages show.'}
            {' '}Their phone number stays private. They are not told about the change.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="expert-name" className="mb-2 block text-[13px] font-semibold">Full name</Label>
            <Input id="expert-name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl bg-secondary/40 text-[15px]" />
            <p className="mt-1.5 text-[12px] text-muted-foreground">Experts cannot change their own name, so fix it here if it is wrong.</p>
          </div>
          <ExpertPhotoInput
            value={answers.photo_url}
            onChange={(url) => set('photo_url', url)}
            onBusyChange={setUploading}
            returnPath="/admin/experts"
            forExpertId={row.userId}
          />
          {EDIT_FIELDS.filter((f) => f.key !== 'phone').map((f) => (
            <ProfileFieldInput key={f.key} field={f} value={answers[f.key] ?? ''} onChange={(v) => set(f.key, v)} />
          ))}
          <div>
            <Label htmlFor="expert-bio" className="mb-2 block text-[13px] font-semibold">Bio</Label>
            <Textarea id="expert-bio" value={answers.bio} onChange={(e) => set('bio', e.target.value)} rows={6} maxLength={2000} className="rounded-xl bg-secondary/40 text-[15px]" />
          </div>
          {EDIT_FIELDS.filter((f) => f.key === 'phone').map((f) => (
            <ProfileFieldInput key={f.key} field={f} value={answers[f.key] ?? ''} onChange={(v) => set(f.key, v)} />
          ))}
          <ExpertLinkedInChoice compact answers={answers} onChange={set} audience="admin" />
          <div>
            <Label htmlFor="expert-email" className="mb-2 block text-[13px] font-semibold">Email</Label>
            <Input id="expert-email" value={row.email} readOnly className="h-12 rounded-xl text-[15px] text-muted-foreground" />
            <p className="mt-1.5 text-[12px] text-muted-foreground">The email they sign in with cannot be changed here.</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button disabled={!changed || uploading || saving} onClick={() => void save()} className="bg-emerald text-white hover:bg-emerald-deep">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The tracks an expert serves in, earliest first, each linking to its page. */
function TrackList({ tracks }: { tracks: ExpertTrackRef[] }) {
  if (tracks.length === 0) {
    return <p className="mt-2 text-sm text-muted-foreground">No tracks picked yet.</p>;
  }
  const rows = tracks
    .map((t) => ({ ...t, session: MOCK_SESSIONS.find((s) => s.id === t.id) }))
    .sort((a, b) => (a.session?.start ?? '99').localeCompare(b.session?.start ?? '99') || a.title.localeCompare(b.title));
  return (
    <div className="mt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {tracks.length === 1 ? 'Serving in 1 track' : `Serving in ${tracks.length} tracks`}
      </p>
      <ul className="mt-1.5 space-y-1">
        {rows.map(({ id, title, session }) => {
          const color = disciplineByName(session?.track)?.color;
          const time = session ? trackTimeLabel(session) : null;
          return (
            <li key={id} className="flex min-w-0 items-center gap-2 text-sm">
              <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-muted-foreground" style={color ? { backgroundColor: color } : undefined} />
              <Link to={`/sessions/${id}`} className="truncate font-medium hover:underline">{session?.title ?? title}</Link>
              {time && <span className="shrink-0 text-muted-foreground">{time}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The organizers-only BeAMentor cleared tick, with who ticked it and when. */
function ClearedTick({ row, disabled, onChange }: {
  row: ExpertDashboardRow;
  disabled: boolean;
  onChange: (cleared: boolean) => void;
}) {
  const id = `cleared-${row.userId}`;
  const cleared = row.clearedAt != null;
  return (
    <div className="mt-2 flex items-start gap-2 text-sm">
      <Checkbox
        id={id}
        checked={cleared}
        disabled={disabled}
        onCheckedChange={(v) => onChange(v === true)}
        className="mt-0.5"
      />
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer font-medium">BeAMentor cleared</label>
        <p className="text-xs text-muted-foreground">
          {cleared
            ? `Ticked ${when(row.clearedAt ?? null)}${row.clearedByName ? ` by ${row.clearedByName}` : ''}. Only organizers see this.`
            : 'Tick once BeAMentor shows EHS in their My Activities. Only organizers see this; they are not told.'}
        </p>
      </div>
    </div>
  );
}

function StageLine({ row }: { row: ExpertDashboardRow }) {
  const cls = 'mt-2 flex items-center gap-1.5 text-xs text-muted-foreground';
  if (row.stage === 'verified') {
    return (
      <p className={cls}>
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald" />
        Profile verified {when(row.verifiedAt)}{row.verifiedByName ? ` by ${row.verifiedByName}` : ''}
      </p>
    );
  }
  if (row.beamentorSubmittedAt) {
    return <p className={cls}><Clock className="h-3.5 w-3.5" /> Submitted BeAMentor {when(row.beamentorSubmittedAt)}</p>;
  }
  return row.requestedAt ? <p className={cls}>Signed up {when(row.requestedAt)}</p> : null;
}
