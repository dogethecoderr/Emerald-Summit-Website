// The expert's last sign-up step, after BeAMentor (Dec 19, 2026): pick the
// tracks to serve in as an expert, all at once, instead of finding each track
// page later. Each pick goes through register_for_session as on a track page,
// so the same rules apply (full tracks, time conflicts, registration closed).
// The LinkedIn question that a track page asks is asked here once. It can be
// skipped; tracks can be changed later on each track page, and an organizer
// can change them in Expert verification (app repo expert_tracks_admin.sql).
// Opening it again later shows the expert's current tracks ticked.
//
// Since Dec 20, 2026 it opens in the expert's discipline, in its colors and
// 3D world (components/DisciplineTrackPicker.tsx): the one their tracks are
// in, or else the one their area of expertise, job title or bio points to
// (models/expertDiscipline.ts, the same words as the app). When the answers
// point to no single discipline, it asks which fits them first.
//
// "How the Summit works" (Dec 22, 2026) sits above it, for experts new to the
// Summit: disciplines, then tracks, then their own schedule.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Info } from '@/components/icons';
import { Button } from '@/components/ui/button';
import SignUpProgress from '../components/SignUpProgress';
import AuthLayout, { AUTH_ENTER, authStagger } from '../components/AuthLayout';
import ExpertLinkedInChoice from '../components/ExpertLinkedInChoice';
import { DisciplineChoices, DisciplineHero, DisciplineTracks } from '../components/DisciplineTrackPicker';
import FunFactLoader from '../components/FunFactLoader';
import HowTheSummitWorks from '../components/HowTheSummitWorks';
import LinkedInIcon from '../components/LinkedInIcon';
import { useAuth } from '../context/AuthContext';
import { useSchedule } from '../context/ScheduleContext';
import { needsCodeOfConduct } from '../models/codeOfConduct';
import { needsBeamentor } from '../models/beamentor';
import { USER_DISCIPLINES } from '../models/disciplines';
import { matchExpertDiscipline, matchReason, withinDisciplines, type ExpertDisciplineMatch } from '../models/expertDiscipline';
import {
  attachedLinkedIn, expertTracksNotice, LINKEDIN_ALREADY_ADDED, LINKEDIN_PLACES, LINKEDIN_URL_KEY, LINKEDIN_VISIBLE_KEY, linkedInAnswers,
  linkedInProblem,
} from '../models/expertLinkedIn';
import { trackChanges } from '../models/expertTracks';
import { conflictMessage } from '../models/registration';
import { MOCK_SESSIONS } from '../models/sessions';
import { roleByName, USER_ROLES } from '../models/roles';
import { needsProfileSetup, saveExpertLinkedIn } from '../services/auth';
import { clearPage } from '../lib/returnAfterSignUp';
import { toggleRegistration } from '../services/sessionRegistration';
import { useSiteSwitches } from '../services/siteSwitches';
import { useSummitContent } from '../services/summitContent';

export default function ExpertTracksPage() {
  const { session, profile, loadingProfile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const schedule = useSchedule();
  const switches = useSiteSwitches();
  useSummitContent();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [changeLinkedIn, setChangeLinkedIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [discipline, setDiscipline] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [match, setMatch] = useState<ExpertDisciplineMatch | null>(null);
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
  const filled = useRef(false);
  // The tracks they had when the ticks were filled in. Comparing with this, not
  // the live list, keeps one an organizer adds meanwhile.
  const before = useRef<string[]>([]);

  // Tick their current expert tracks and fill their last LinkedIn answer once,
  // when the schedule has loaded; later profile re-reads (a tab refocus) must not wipe picks.
  useEffect(() => {
    if (filled.current || schedule.loading || schedule.scheduleError || profile == null) return;
    filled.current = true;
    before.current = [...schedule.expertSchedule];
    setPicked(new Set(schedule.expertSchedule));
    const d = (profile.details ?? {}) as Record<string, unknown>;
    setAnswers({
      [LINKEDIN_VISIBLE_KEY]: String(d[LINKEDIN_VISIBLE_KEY] ?? ''),
      [LINKEDIN_URL_KEY]: String(d[LINKEDIN_URL_KEY] ?? ''),
    });
    // Open where their tracks are, or where their sign-up answers point.
    const names = USER_DISCIPLINES.map((x) => x.name);
    const serving = MOCK_SESSIONS.find((s) => s.id === schedule.expertSchedule[0])?.track;
    if (serving && names.includes(serving)) {
      setDiscipline(serving);
      setWhy('Where your tracks are');
      return;
    }
    const text = (k: string) => String(d[k] ?? '').trim();
    const answered = { expertise: text('expertise'), title: text('title'), bio: text('bio') };
    const m = withinDisciplines(matchExpertDiscipline(answered), names);
    setMatch(m);
    if (m.disciplineId) {
      setDiscipline(m.disciplineId);
      setWhy(matchReason(m, answered));
    }
  }, [schedule.loading, schedule.scheduleError, schedule.expertSchedule, profile]);

  const sessions = MOCK_SESSIONS;
  // /pick-tracks sends experts here, so a remembered visit to it is done with.
  const arrived = profile?.role === 'expert' && !needsProfileSetup(profile) && !needsCodeOfConduct(profile) && !needsBeamentor(profile);
  useEffect(() => {
    if (arrived) clearPage();
  }, [arrived]);

  // Everything else on their day: spectating, participating, managing.
  const busy = useMemo(
    () => new Set([...schedule.mySchedule, ...schedule.spectating, ...schedule.volunteerSchedule]),
    [schedule.mySchedule, schedule.spectating, schedule.volunteerSchedule],
  );
  const held = useMemo(() => new Set([...schedule.expertSchedule, ...schedule.spectating]), [schedule.expertSchedule, schedule.spectating]);

  if (!loadingProfile && session == null) return <Navigate to="/home" replace />;
  if (loadingProfile || profile == null) return <FunFactLoader label="Loading your account" />;
  if (profile.role !== 'expert') return <Navigate to="/home" replace />;
  if (needsProfileSetup(profile) || needsCodeOfConduct(profile)) return <Navigate to="/profile" replace />;
  if (needsBeamentor(profile)) return <Navigate to="/expert/beamentor" replace />;

  const role = roleByName('expert') ?? USER_ROLES[0];
  const details = (profile.details ?? {}) as Record<string, unknown>;
  const attached = changeLinkedIn ? null : attachedLinkedIn(details);
  const verified = profile.beamentor_verified_at != null;
  const closed = switches.loaded && !switches.registrationOpen;
  const { added, removed } = trackChanges(before.current, [...picked]);
  const open = USER_DISCIPLINES.find((x) => x.name === discipline) ?? null;
  const titleOf = (id: string) => sessions.find((s) => s.id === id)?.title ?? 'That track';

  const finish = () => navigate('/home', { replace: true });

  const save = async () => {
    setError(null);
    setProblems([]);
    if (added.length === 0 && removed.length === 0) return finish();
    if (added.length > 0 && !attached) {
      const problem = linkedInProblem(answers, { mustChoose: true });
      if (problem) return setError(problem);
    }
    setSaving(true);
    try {
      if (added.length > 0 && !attached) {
        const next = linkedInAnswers(answers);
        if ([LINKEDIN_VISIBLE_KEY, LINKEDIN_URL_KEY].some((k) => String(details[k] ?? '') !== next[k])) {
          await saveExpertLinkedIn(next);
          await refreshProfile?.();
        }
      }
      const failed: string[] = [];
      const now = new Set(schedule.expertSchedule);
      for (const id of removed) {
        const result = await toggleRegistration(id, { add: false });
        if (result.outcome === 'invalid_project') failed.push(`${titleOf(id)}: ${result.message}`);
        else now.delete(id);
      }
      for (const id of added) {
        const result = await toggleRegistration(id, { add: true, type: 'expert' });
        if (result.outcome === 'added') { now.add(id); continue; }
        if (result.outcome === 'conflict') failed.push(`${titleOf(id)}: ${conflictMessage(result.conflictKind, result.conflictingTitle, 'expert')}`);
        else if (result.outcome === 'full') failed.push(`${titleOf(id)}: This track is full.`);
        else if (result.outcome === 'invalid_project' || result.outcome === 'limit_reached') failed.push(`${titleOf(id)}: ${result.message}`);
        else failed.push(`${titleOf(id)}: This track could not be added.`);
      }
      await schedule.reload();
      if (failed.length > 0) {
        // Show what was actually saved, with the reasons for the rest.
        setProblems(failed);
        before.current = [...now];
        setPicked(now);
        return;
      }
      toast.success(added.length > 0 ? 'Your tracks are on your day.' : 'Your tracks are saved.');
      finish();
    } catch {
      setError("Couldn't save your tracks. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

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
        <SignUpProgress role="expert" stage="tracks" className="mb-8" />
        <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight">Pick your tracks</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          Pick the tracks you'd like to serve in as an expert. You can always change this later.
        </p>
      </div>

      <form
        className="animate-fade-up mt-8 space-y-8 motion-reduce:animate-none"
        style={{ animationDelay: '90ms' }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {closed ? (
          <p className="flex max-w-2xl gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3.5 text-[15px]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
            Track sign-up is closed right now. Come back once it opens, or a Summit organizer can add your tracks for you.
          </p>
        ) : (
          <div ref={pickerRef} className="space-y-8 border-t border-border pt-8">
            {!schedule.loading && showHow && (
              <HowTheSummitWorks
                audience="expert"
                discipline={open?.name}
                current={open == null ? 1 : 2}
                className="border-b border-border pb-8"
              />
            )}
            {schedule.loading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Loading tracks…</p>
            ) : choosing || open == null ? (
              <DisciplineChoices
                disciplines={USER_DISCIPLINES}
                fits={open == null ? match?.candidates ?? [] : []}
                current={open}
                pickedIn={(name) => sessions.filter((s) => s.track === name && picked.has(s.id)).length}
                onChoose={(name) => { setDiscipline(name); setWhy(null); setChoosing(false); setShowHow(false); }}
                onBack={() => setChoosing(false)}
              />
            ) : (
              <>
                <DisciplineHero discipline={open} why={why} onChange={() => { setChoosing(true); setShowHow(false); }} />
                <DisciplineTracks
                  discipline={open}
                  disciplines={USER_DISCIPLINES}
                  rules={{ all: sessions, picked, busy, held, conflictsOn: switches.scheduleConflictsOn, showTimes: switches.showTimes }}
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

        {!closed && added.length > 0 && (
          <section className="space-y-4 border-t border-border pt-8">
            <h2 className="font-display text-2xl font-bold tracking-tight">Your expert profile</h2>
            <p className="text-[15px] leading-relaxed">{expertTracksNotice(verified)}</p>
            {attached ? (
              <div role="status" className="rounded-xl border border-border bg-secondary/40 p-4">
                <p className="flex items-center gap-2 text-[15px] font-semibold">
                  <LinkedInIcon size={16} /> {LINKEDIN_ALREADY_ADDED.heading}
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{LINKEDIN_PLACES}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                  <a href={attached} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate text-emerald underline-offset-2 hover:underline">
                    {attached.replace(/^https:\/\/(www\.)?/, '')}
                  </a>
                  <button type="button" onClick={() => setChangeLinkedIn(true)} className="font-semibold text-foreground underline underline-offset-2">
                    {LINKEDIN_ALREADY_ADDED.change}
                  </button>
                </div>
              </div>
            ) : (
              <ExpertLinkedInChoice
                answers={answers}
                onChange={(k, v) => {
                  setError(null);
                  setAnswers((a) => ({ ...a, [k]: v }));
                }}
              />
            )}
          </section>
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

        <Button
          type="submit"
          className="glow-emerald h-12 w-full rounded-xl bg-primary text-[15px] font-semibold hover:bg-emerald"
          disabled={saving || (!closed && schedule.loading)}
        >
          {saving
            ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            : 'Continue to the app'}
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
    </AuthLayout>
  );
}
