// Pick your tracks, the last sign-up step for everyone but experts (Dec 22,
// 2026; experts have ExpertTracksPage). Participants, volunteers and
// organizers choose Participate or Spectate for each track they tick,
// starting on Participate; spectators spectate every track. Continue asks
// each participating track's own questions (project, solo or team), then adds
// them all through register_for_session, so a track page's rules apply. It
// can be skipped, and every track can be changed later on its page. The app
// has the same step (lib/screens/auth/pick_tracks_screen.dart).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Info } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import SignUpProgress from '../components/SignUpProgress';
import AuthLayout, { AUTH_ENTER, authStagger } from '../components/AuthLayout';
import { DisciplineChoices, DisciplineHero, DisciplineTracks } from '../components/DisciplineTrackPicker';
import FunFactLoader from '../components/FunFactLoader';
import HowTheSummitWorks from '../components/HowTheSummitWorks';
import { TeamCodeChip } from '../components/session/ProjectCard';
import RegistrationForm, { type RegistrationFormResult } from '../components/session/RegistrationForm';
import { useAuth } from '../context/AuthContext';
import { useSchedule } from '../context/ScheduleContext';
import { clearPage, rememberPage } from '../lib/returnAfterSignUp';
import { needsCodeOfConduct } from '../models/codeOfConduct';
import { USER_DISCIPLINES } from '../models/disciplines';
import { choosesHowToJoin, PICK_TRACKS_PATH, silentProject, trackJoins, type JoinType, type TrackJoin } from '../models/pickTracks';
import { missingGateField } from '../models/profileFields';
import { conflictMessage, registrationAsksAnything, type RegistrationResult } from '../models/registration';
import { roleByName, USER_ROLES } from '../models/roles';
import { MOCK_SESSIONS } from '../models/sessions';
import { needsProfileSetup } from '../services/auth';
import { toggleRegistration } from '../services/sessionRegistration';
import { useSiteSwitches } from '../services/siteSwitches';
import { useSummitContent } from '../services/summitContent';

type Forms = Record<string, RegistrationFormResult>;
type Choices = Record<string, JoinType | undefined>;

/** Why a track could not be added, or null when it was. */
function refusal(result: RegistrationResult, role: string): string | null {
  switch (result.outcome) {
    case 'added': return null;
    case 'conflict': return conflictMessage(result.conflictKind, result.conflictingTitle, role);
    case 'full': return 'This track is full.';
    case 'participation_closed': return 'Sign-up to participate has closed. You can still spectate.';
    case 'invalid_project':
    case 'limit_reached': return result.message;
    default: return 'This track could not be added.';
  }
}

export default function PickTracksPage() {
  const { session, profile, loadingProfile } = useAuth();
  const navigate = useNavigate();
  const schedule = useSchedule();
  const switches = useSiteSwitches();
  useSummitContent();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [choices, setChoices] = useState<Choices>({});
  const [forms, setForms] = useState<Forms>({});
  /** The track whose questions are open. */
  const [asking, setAsking] = useState<string | null>(null);
  const [codes, setCodes] = useState<{ title: string; code: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [discipline, setDiscipline] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [showOthers, setShowOthers] = useState<boolean | null>(null);
  // "How the Summit works" shows only on the view the page opens on; choosing
  // or changing a discipline ends it, so nobody sees it twice.
  const [showHow, setShowHow] = useState(true);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Start the new view at its top, not wherever the last one was scrolled to.
  useEffect(() => {
    const el = pickerRef.current;
    if (!showHow && el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [showHow, discipline, choosing]);

  // Opened signed out (from an email, say): Home asks them to sign in, and
  // ReturnAfterSignUp brings them back here. Once here, it's done with.
  const signedOut = !loadingProfile && session == null;
  const unfinished = needsProfileSetup(profile) || missingGateField(profile as Parameters<typeof missingGateField>[0]) || needsCodeOfConduct(profile);
  const arrived = profile != null && !unfinished && profile.role !== 'expert';
  useEffect(() => {
    if (signedOut) rememberPage(PICK_TRACKS_PATH);
    else if (arrived) clearPage();
  }, [signedOut, arrived]);

  // Tracks already on their day stay as they are; their own page changes them.
  const onDay = useMemo(
    () => new Set([...schedule.mySchedule, ...schedule.expertSchedule, ...schedule.spectating, ...schedule.volunteerSchedule]),
    [schedule.mySchedule, schedule.expertSchedule, schedule.spectating, schedule.volunteerSchedule],
  );

  if (signedOut) return <Navigate to="/home" replace />;
  if (loadingProfile || profile == null) return <FunFactLoader label="Loading your account" />;
  if (unfinished) {
    return <Navigate to="/profile" replace />;
  }
  if (profile.role === 'expert') return <Navigate to="/expert/tracks" replace />;

  const roleName = (profile.role as string | undefined) ?? 'participant';
  const role = roleByName(roleName) ?? USER_ROLES[0];
  const chooses = choosesHowToJoin(roleName);
  const sessions = MOCK_SESSIONS;
  const closed = switches.loaded && !switches.registrationOpen;
  const open = USER_DISCIPLINES.find((x) => x.name === discipline) ?? null;
  const joinsFor = (c: Choices): TrackJoin[] => trackJoins(picked, {
    role: roleName,
    sessions,
    choices: c,
    grade: (profile.details as Record<string, unknown> | null | undefined)?.grade,
    cap: switches.maxParticipating,
    participating: schedule.mySchedule.length,
  });
  const joins = joinsFor(choices);
  const joinOf = new Map(joins.map((j) => [j.id, j]));
  const trackOf = (id: string) => sessions.find((s) => s.id === id);
  const asks = (list: TrackJoin[]) => list.filter((j) => {
    const s = trackOf(j.id);
    return j.type === 'participant' && s != null && registrationAsksAnything(s);
  });

  const finish = () => navigate('/home', { replace: true });

  const save = async (list: TrackJoin[], answered: Forms) => {
    setSaving(true);
    const failed: string[] = [];
    const newCodes: { title: string; code: string }[] = [];
    const tried = new Set<string>();
    let lost = false;
    try {
      for (const j of list) {
        const s = trackOf(j.id);
        if (!s) continue;
        const form = j.type === 'participant' && registrationAsksAnything(s) ? answered[j.id] : undefined;
        const result = await toggleRegistration(j.id, {
          add: true,
          type: j.type,
          answers: form?.answers,
          project: form?.project ?? (j.type === 'participant' ? silentProject(s) : undefined),
        });
        tried.add(j.id);
        const why = refusal(result, roleName);
        if (why) failed.push(`${s.title}: ${why}`);
        else if (result.outcome === 'added' && result.teamCode) newCodes.push({ title: s.title, code: result.teamCode });
      }
    } catch {
      lost = true;
    }
    await schedule.reload().catch(() => {});
    setSaving(false);
    // Whatever went through is on their day now; keep only the tracks not tried.
    setPicked(new Set(list.map((j) => j.id).filter((id) => !tried.has(id))));
    setProblems(failed);
    setCodes(newCodes);
    if (lost) return setError("Couldn't save all of your tracks. Check your connection and try again.");
    if (failed.length > 0) return;
    toast.success('Your tracks are on your day.');
    // A new team's code shows first; closing it finishes.
    if (newCodes.length === 0) finish();
  };

  /** Asks the next participating track's questions, or saves when all are answered. */
  const proceed = (list: TrackJoin[], answered: Forms) => {
    const next = asks(list).find((j) => !answered[j.id]);
    setAsking(next?.id ?? null);
    if (!next) void save(list, answered);
  };

  const submit = () => {
    setError(null);
    setProblems([]);
    if (closed || joins.length === 0) return finish();
    proceed(joins, forms);
  };

  const askingTrack = asking ? trackOf(asking) : undefined;
  const asked = asks(joins);

  return (
    <AuthLayout
      fullScreen
      accent={role.color}
      icon={role.icon}
      eyebrow="Set up your profile"
      title={role.label}
      backLabel="Home"
      onBack={finish}
    >
      <div style={authStagger(1)} className={AUTH_ENTER}>
        <SignUpProgress role={profile.role as string} subtype={profile.volunteer_subtype as string | null} stage="tracks" grade={(profile.details as Record<string, string> | null | undefined)?.grade} className="mb-8" />
        <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight">Pick your tracks</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          {chooses
            ? "Pick the tracks you'd like to join. You can always change this later."
            : "Pick the tracks you'd like to watch. You can always change this later."}
        </p>
      </div>

      <form
        className="animate-fade-up mt-8 space-y-8 motion-reduce:animate-none"
        style={{ animationDelay: '90ms' }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {closed ? (
          <p className="flex max-w-2xl gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3.5 text-[15px]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
            Track sign-up is not open yet. You can add tracks from the Disciplines page once it opens.
          </p>
        ) : (
          <div ref={pickerRef} className="space-y-8 border-t border-border pt-8">
            {showHow && (
              <HowTheSummitWorks
                audience={chooses ? 'participant' : 'spectator'}
                discipline={open?.name}
                current={open == null ? 1 : 2}
                className="border-b border-border pb-8"
              />
            )}
            {schedule.loading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Loading tracks…</p>
            ) : choosing || open == null ? (
              <DisciplineChoices
                title="Which discipline interests you most?"
                disciplines={USER_DISCIPLINES}
                fits={[]}
                current={open}
                pickedIn={(name) => sessions.filter((s) => s.track === name && picked.has(s.id)).length}
                onChoose={(name) => { setDiscipline(name); setChoosing(false); setShowHow(false); }}
                onBack={() => setChoosing(false)}
              />
            ) : (
              <>
                <DisciplineHero
                  discipline={open}
                  why={null}
                  eyebrow="You chose"
                  changeLabel="Choose another discipline"
                  onChange={() => { setChoosing(true); setShowHow(false); }}
                />
                <DisciplineTracks
                  discipline={open}
                  disciplines={USER_DISCIPLINES}
                  rules={{
                    all: sessions, picked, busy: onDay, onDay, conflictsOn: switches.scheduleConflictsOn, showTimes: switches.showTimes,
                    joinOf: chooses ? (id) => joinOf.get(id) : undefined,
                    onJoin: (id, type) => setChoices((c) => ({ ...c, [id]: type })),
                  }}
                  showOthers={showOthers ?? sessions.some((s) => s.track !== open.name && picked.has(s.id))}
                  onShowOthers={setShowOthers}
                  onToggle={(id, on) => {
                    const next = new Set(picked);
                    if (on) next.add(id); else next.delete(id);
                    setPicked(next);
                    setProblems([]);
                  }}
                />
              </>
            )}
          </div>
        )}

        {problems.length > 0 && (
          <div role="alert" className="space-y-1.5 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">
            <p className="font-semibold">Some tracks could not be saved. The rest are on your day.</p>
            <ul className="list-disc space-y-1 pl-5">
              {problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        {asked.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Next, a few questions for {asked.length === 1 ? 'the track' : `the ${asked.length} tracks`} you're participating in.
          </p>
        )}
        <Button
          type="submit"
          className="glow-emerald h-12 w-full rounded-xl bg-primary text-[15px] font-semibold hover:bg-emerald"
          disabled={saving || (!closed && schedule.loading)}
        >
          {saving
            ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            : asked.length > 0 ? 'Continue' : 'Continue to the app'}
        </Button>
        {!closed && (
          <button
            type="button"
            onClick={finish}
            disabled={saving}
            className="mx-auto block text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Skip for now
          </button>
        )}
      </form>

      {askingTrack && (
        <RegistrationForm
          key={askingTrack.id}
          open
          session={askingTrack}
          progress={asked.length > 1 ? `${asked.findIndex((j) => j.id === askingTrack.id) + 1} of ${asked.length}` : undefined}
          onCancel={() => setAsking(null)}
          onSpectate={() => {
            const next: Choices = { ...choices, [askingTrack.id]: 'spectator' };
            setChoices(next);
            proceed(joinsFor(next), forms);
          }}
          onSubmit={(result) => {
            const next = { ...forms, [askingTrack.id]: result };
            setForms(next);
            proceed(joins, next);
          }}
        />
      )}

      <Dialog
        open={codes.length > 0}
        onOpenChange={(o) => {
          if (o) return;
          setCodes([]);
          if (problems.length === 0 && error == null) finish();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{codes.length === 1 ? 'Your team code' : 'Your team codes'}</DialogTitle>
            <DialogDescription>
              Share {codes.length === 1 ? 'this code' : 'each code'} with your teammates. They enter it when they register for the track. You can always find it on the track's page.
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-3">
            {codes.map((c) => (
              <li key={c.code} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">{c.title}</span>
                <TeamCodeChip code={c.code} />
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button
              type="button"
              onClick={() => {
                setCodes([]);
                if (problems.length === 0 && error == null) finish();
              }}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AuthLayout>
  );
}
