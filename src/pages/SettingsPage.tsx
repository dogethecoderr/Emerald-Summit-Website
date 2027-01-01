import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftRight, Award, Bug, CalendarDays, ChartLine, ChevronRight, Clock, HeartHandshake, LogOut, MapPin,
  Palette, QrCode, ScanLine, ShieldCheck, Team, Trash2, UserRound, Users, CameraOff,
  Mail, Megaphone,
} from '@/components/icons';
import { useSummitStatus } from '../services/summitStatus';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import PageHeader from '../components/PageHeader';
import QrPassModal from '../components/QrPassModal';
import ReportDialog from '../components/ReportDialog';
import ChangeRoleDialog from '../components/ChangeRoleDialog';
import DeleteAccountDialog from '../components/DeleteAccountDialog';
import ThemeToggle from '../components/ThemeToggle';
import { useRequireProfile } from '../hooks/useRequireProfile';
import { useAuth } from '../context/AuthContext';
import { isStudentOrExpert, roleByName, roleLabelFor, SUPPORT_EMAIL, USER_ROLES } from '../models/roles';
import { APP_PATH } from '../models/app';
import { FUTURE_PROGRAMS_CHOICE } from '../models/privacy';
import { deleteMyAccount, saveProfileDetails, signOut, type Profile } from '../services/auth';
import { saveEmailUpdates } from '../services/emailUpdates';
import { answersToSave, askedFields, formFields, isRealSchoolName, parentProblem } from '../models/profileFields';
import ProfileFieldInput from '../components/ProfileFieldInput';
import ExpertPhotoInput from '../components/ExpertPhotoInput';
import ExpertLinkedInChoice from '../components/ExpertLinkedInChoice';
import { linkedInAnswers, linkedInProblem } from '../models/expertLinkedIn';
import { tracksBeamentor } from '../models/beamentor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import BackButton from '../components/BackButton';
import TeamProfileSection from '../components/TeamProfileSection';

function SettingsRow({ icon: Icon, title, subtitle, onClick, destructive }: {
  icon: typeof UserRound;
  title: string;
  subtitle?: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-accent/50">
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', destructive ? 'bg-red-500/10 text-red-500' : 'bg-emerald/15 text-emerald-mint')}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[14px] font-semibold', destructive && 'text-red-500')}>{title}</span>
        {subtitle && <span className="mt-0.5 block text-[12px] text-muted-foreground">{subtitle}</span>}
      </span>
      {!destructive && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
    </button>
  );
}

/** A menu row for something only the mobile app can do: it opens the app's page. */
function AppOnlyRow({ icon: Icon, title, subtitle }: { icon: typeof UserRound; title: string; subtitle: string }) {
  return (
    <Link to={APP_PATH} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/60">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-muted-foreground">{title}</span>
        <span className="mt-0.5 block text-[12px] text-muted-foreground">{subtitle}</span>
      </span>
      <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Mobile app only</span>
    </Link>
  );
}

function ProfileSettings({ profile, onSaved }: { profile: Profile; onSaved: () => Promise<unknown> }) {
  const navigate = useNavigate();
  // The same questions the account answered at sign-up, like the app's Edit profile.
  const detailsOf = (p: Profile) => Object.fromEntries(
    Object.entries((p.details ?? {}) as Record<string, unknown>).map(([k, v]) => [k, v == null ? '' : String(v)]),
  );
  const [name, setName] = useState(profile.name ?? '');
  const [answers, setAnswers] = useState<Record<string, string>>(() => detailsOf(profile));
  const fields = askedFields(formFields(profile.role, profile.volunteer_subtype), answers.grade);
  const [isSaving, setIsSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const askPhoto = profile.role === 'expert' && tracksBeamentor(profile);
  const askLinkedIn = profile.role === 'expert';
  // Experts cannot change their name once they have one (app repo
  // expert_name_lock.sql); an admin fixes it in Expert verification.
  const nameLocked = profile.role === 'expert' && (profile.name ?? '').trim() !== '';

  // The profile is re-read when the tab comes back into focus. Reset the form only
  // for another account or when nothing was changed, so switching to LinkedIn to
  // copy a link no longer throws away what was typed.
  const formFor = useRef(profile.id);
  useEffect(() => {
    if (formFor.current === profile.id && isDirtyRef.current) return;
    formFor.current = profile.id;
    setName(profile.name ?? '');
    setAnswers(detailsOf(profile));
  }, [profile]);

  const saved = detailsOf(profile);
  const isDirty = name !== (profile.name ?? '') || fields.some((f) => (answers[f.key] ?? '') !== (saved[f.key] ?? ''))
    || (askPhoto && (answers.photo_url ?? '') !== (saved.photo_url ?? ''))
    || (askLinkedIn && ['linkedin_visible', 'linkedin_url'].some((k) => (answers[k] ?? '') !== (saved[k] ?? '')));
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirtyRef.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (isDirtyRef.current) toast.error('You have unsaved profile changes', { description: 'Your edits were not saved.' });
    };
  }, []);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Name is required.');
      return;
    }
    const missing = fields.find((f) => f.required && !(answers[f.key] ?? '').trim());
    if (missing) {
      toast.error(missing.key === 'phone' ? 'Mobile number is required.' : `Please answer "${missing.label}".`);
      return;
    }
    if (fields.some((f) => f.schoolPicker && (answers[f.key] ?? '').trim() && !isRealSchoolName(answers[f.key]))) {
      toast.error("Type your school's full name.");
      return;
    }
    const badParent = fields.map((f) => parentProblem(f, answers[f.key])).find(Boolean);
    if (badParent) {
      toast.error(badParent);
      return;
    }
    // Experts from before the LinkedIn choice don't have to make it to save.
    const linkedInError = askLinkedIn ? linkedInProblem(answers, { mustChoose: false }) : null;
    if (linkedInError) {
      toast.error(linkedInError);
      return;
    }
    setIsSaving(true);
    try {
      const out = answersToSave(fields, answers);
      if (askPhoto) out.photo_url = answers.photo_url ?? '';
      if (askLinkedIn) Object.assign(out, linkedInAnswers(answers));
      await saveProfileDetails(name, out, false);
      await onSaved();
      isDirtyRef.current = false;
      toast.success('Profile updated');
    } catch {
      toast.error('Could not save your profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[43.2rem] space-y-5">
      <BackButton onClick={() => navigate('/account')} className="!mb-2">Profile</BackButton>
      <h2 className="font-display text-2xl font-semibold tracking-tight">Edit profile</h2>
      <div className="space-y-4 rounded-2xl border border-border/70 bg-card/70 p-5">
        <div className="space-y-2">
          <Label htmlFor="profile-name">Full name</Label>
          <Input
            id="profile-name"
            autoComplete="name"
            value={name}
            readOnly={nameLocked}
            aria-describedby={nameLocked ? 'profile-name-locked' : undefined}
            className={nameLocked ? 'text-muted-foreground' : undefined}
            onChange={(e) => setName(e.target.value)}
          />
          {nameLocked && (
            <p id="profile-name-locked" className="text-[12px] text-muted-foreground">
              Your name is shown on your expert profile, so only the Summit team can change it. If it is wrong, email {SUPPORT_EMAIL}.
            </p>
          )}
        </div>
        {askPhoto && (
          <ExpertPhotoInput value={answers.photo_url ?? ''} onChange={(url) => setAnswers((a) => ({ ...a, photo_url: url }))} onBusyChange={setPhotoBusy} returnPath="/account/edit" />
        )}
        {fields.map((f) => (
          <ProfileFieldInput key={f.key} field={f} value={answers[f.key] ?? ''} onChange={(v) => setAnswers((a) => ({ ...a, [f.key]: v }))} />
        ))}
        {askLinkedIn && (
          <ExpertLinkedInChoice compact answers={answers} onChange={(k, v) => setAnswers((a) => ({ ...a, [k]: v }))} />
        )}
        <div className="space-y-2">
          <Label htmlFor="profile-email">Email</Label>
          <Input id="profile-email" type="email" value={profile.email} readOnly />
        </div>
        <Button onClick={handleSave} disabled={isSaving || photoBusy}>{isSaving ? 'Saving…' : 'Save profile'}</Button>
        {profile.role === 'expert' && (
          <p className="border-t border-border/60 pt-4 text-[13px] text-muted-foreground">
            If something on your profile looks wrong, you can always email{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-emerald hover:underline">{SUPPORT_EMAIL}</a>.
          </p>
        )}
      </div>
      <TeamProfileSection />
    </div>
  );
}

/** Emails from the Summit team, on or off. An email's Unsubscribe link turns it off too. */
function EmailUpdatesRow({ profile }: { profile: Profile }) {
  const { refreshProfile } = useAuth();
  const [on, setOn] = useState(profile.email_updates !== false);
  const [saving, setSaving] = useState(false);
  useEffect(() => setOn(profile.email_updates !== false), [profile.email_updates]);

  const change = async (next: boolean) => {
    setOn(next);
    setSaving(true);
    try {
      await saveEmailUpdates(profile.id, next);
      await refreshProfile();
    } catch {
      setOn(!next);
      toast.error("Couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald/15 text-emerald-mint"><Mail className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1">
        <label htmlFor="email-updates" className="block text-[14px] font-semibold">Email updates</label>
        <span className="mt-0.5 block text-[12px] text-muted-foreground">General emails to everyone. Summit announcements and emails about your account and tracks always arrive.</span>
      </span>
      <Switch id="email-updates" checked={on} disabled={saving} onCheckedChange={(next) => void change(next)} />
    </div>
  );
}

function ProfileHub({ profile }: { profile: Profile }) {
  const navigate = useNavigate();
  const roleName = profile.role ?? 'participant';
  const role = roleByName(roleName) ?? USER_ROLES[0];
  const roleLabel = roleLabelFor(roleName, profile.volunteer_subtype);
  const [signingOut, setSigningOut] = useState(false);
  const [changeRoleOpen, setChangeRoleOpen] = useState(false);
  const [qrPassOpen, setQrPassOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const canOpenVolunteerHub = ['volunteer', 'ambassador', 'admin'].includes(roleName);
  const isAdmin = roleName === 'admin';
  const isVolunteer = roleName === 'volunteer' || roleName === 'ambassador';
  const canCheckIn = isAdmin || profile.can_check_in_front_desk === true;
  const status = useSummitStatus();

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      navigate('/home', { replace: true });
    } catch (error) {
      setSigningOut(false);
      toast.error(`Sign out failed: ${error}`);
    }
  };

  return (
    <div className="mx-auto max-w-[43.2rem] space-y-6">
      <section className="rounded-2xl border border-border/70 bg-card/70 p-5">
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white" style={{ background: role.color }}><UserRound className="h-7 w-7" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="break-words font-display text-xl font-semibold">{profile.name || 'Summit User'}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{roleLabel}</p>
            <p className="mt-1 break-words text-sm text-muted-foreground">{profile.email}</p>
          </div>
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/70">
        <SettingsRow icon={QrCode} title="My QR Pass" subtitle="Show your pass at the front desk" onClick={() => setQrPassOpen(true)} />
      </section>
      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/70">
        <SettingsRow icon={Bug} title="Report a bug/send feedback" subtitle="Something broken, an idea, or something confusing? Tell us, with screenshots" onClick={() => setReportOpen(true)} />
      </section>
      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/70">
        <div className="border-b border-border/60 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Settings</div>
        <div className="divide-y divide-border/60">
          <SettingsRow icon={UserRound} title="Edit profile" subtitle="Your name and contact details" onClick={() => navigate('/account/edit')} />
          {profile.email_updates !== undefined && <EmailUpdatesRow profile={profile} />}
          <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald/15 text-emerald-mint dark:text-primary"><Palette className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1"><span className="block text-[14px] font-semibold">Appearance</span><span className="mt-0.5 block text-[12px] text-muted-foreground">System is dark from 7 PM to 7 AM</span></span>
            <ThemeToggle labels />
          </div>
          {isVolunteer && <SettingsRow icon={CalendarDays} title="Tracks I'm managing" subtitle="Take attendance for tracks you run" onClick={() => navigate('/volunteer')} />}
          {status.feedbackOpen && roleName === 'expert' && <SettingsRow icon={Award} title="Summit feedback" subtitle="Rate your tracks, the Summit and the app" onClick={() => navigate('/follow-up')} />}
          {status.feedbackOpen && (isVolunteer || isAdmin) && <SettingsRow icon={HeartHandshake} title="Volunteer for EAF again?" subtitle="Let us know" onClick={() => navigate('/follow-up')} />}
          {(isVolunteer || isAdmin) && <SettingsRow icon={Clock} title="Track volunteer hours" subtitle="Your logged hours and Summit-day hours" onClick={() => navigate('/volunteer/hours')} />}
          {canOpenVolunteerHub && <SettingsRow icon={Users} title="Volunteer hub" subtitle="Volunteers, organizers, and how to reach them" onClick={() => navigate('/volunteer/contacts')} />}
          {canCheckIn && <AppOnlyRow icon={ScanLine} title="Front desk check-in" subtitle="Scanning QR passes needs the phone camera, so check people in from the Emerald Summit app." />}
          {isAdmin && <SettingsRow icon={Megaphone} title="Send a notification" subtitle="Email everyone in the app" onClick={() => navigate('/admin/send-notification')} />}
          {isAdmin && <SettingsRow icon={ChartLine} title="Metrics" subtitle="Who signed up, from which schools, for what" onClick={() => navigate('/admin/metrics')} />}
          {isAdmin && <SettingsRow icon={CameraOff} title="Photo permission" subtitle="Who did not allow photos" onClick={() => navigate('/admin/photo-permission')} />}
          {isAdmin && <SettingsRow icon={ShieldCheck} title="Expert verification" subtitle="Verify experts and track BeAMentor clearance" onClick={() => navigate('/admin/experts')} />}
          {isAdmin && <SettingsRow icon={Team} title="Team profiles" subtitle="The Team page's cards, and which account each belongs to" onClick={() => navigate('/admin/team')} />}
          {isAdmin && <SettingsRow icon={MapPin} title="Manage rooms" subtitle="The rooms tracks can be held in" onClick={() => navigate('/admin/rooms')} />}
          <SettingsRow icon={ArrowLeftRight} title="Change role" subtitle={`Currently ${roleLabel}`} onClick={() => setChangeRoleOpen(true)} />
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/70">
        <div className="divide-y divide-border/60">
          <SettingsRow icon={LogOut} title={signingOut ? 'Signing out…' : 'Sign out'} onClick={handleSignOut} destructive />
          <SettingsRow icon={Trash2} title="Delete account" subtitle="Permanently delete your Summit account" onClick={() => setDeleteOpen(true)} destructive />
        </div>
      </section>
      <QrPassModal open={qrPassOpen} onOpenChange={setQrPassOpen} profile={profile} />
      <ChangeRoleDialog open={changeRoleOpen} onOpenChange={setChangeRoleOpen} />
      <DeleteAccountDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        email={profile.email ?? ''}
        askFuturePrograms={FUTURE_PROGRAMS_CHOICE && isStudentOrExpert(profile)}
        onDelete={async (futurePrograms) => {
          await deleteMyAccount(futurePrograms);
          toast.success('Your account was deleted.');
          navigate('/home', { replace: true });
        }}
      />
      <ReportDialog open={reportOpen} onOpenChange={setReportOpen} defaultName={profile.name ?? ''} email={profile.email} />
    </div>
  );
}

export default function SettingsPage() {
  const { section } = useParams();
  const { ready, redirect } = useRequireProfile({ allowPendingExpert: true });
  const { profile, refreshProfile } = useAuth();
  if (redirect) return <Navigate to={redirect} replace />;
  if (!ready || profile == null) return <div className="mx-auto max-w-3xl space-y-4 px-6 py-16"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full rounded-2xl" /></div>;
  if (section && section !== 'edit' && section !== 'profile') return <Navigate to="/account" replace />;
  return (
    <AppShell>
      {!section && <><PageHeader label="Emerald High School, Dublin, CA" title="Profile" /><div className="-mt-4 mb-8 border-t border-border/60" /></>}
      {section ? <ProfileSettings profile={profile} onSaved={refreshProfile} /> : <ProfileHub profile={profile} />}
    </AppShell>
  );
}
