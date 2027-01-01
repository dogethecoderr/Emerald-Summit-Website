// Sign-up with Archie asking one question per screen (Dec 20, 2026), the same
// as the app's lib/screens/auth/archie_onboarding_screen.dart: a progress bar
// with a back arrow, Archie hopping in with the question typing itself out in
// a speech bubble, one answer, and a big Continue. Optional questions can be
// skipped. The first question is how they are joining (their role, saved on
// Continue, since it decides the rest). Someone who came from a button or link
// that names a role gets that role and starts on the next question instead.
// Every later question says the role, with Switch role beside it, which goes
// back to the first one. Then the full name, filled in from
// Google or Apple; the next one greets them by first name. An expert ends with
// a headshot, their own photo or the one from LinkedIn.
//
// ProfileSetupPage shows this for a new account; Change role and the gates
// still use its form. Progress is kept in sessionStorage, so leaving to
// connect LinkedIn for the headshot and coming back picks up where they were.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, Info } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { roleByName, roleWithArticle } from '../models/roles';
import { cn } from '@/lib/utils';
import ArchieSays from './ArchieSays';
import { AUTH_BUTTON_GO } from './authButton';
import ExpertPhotoInput from './ExpertPhotoInput';
import ProfileFieldInput from './ProfileFieldInput';
import RolePicker from './RolePicker';
import SignUpProgress from './SignUpProgress';
import { ARCHIE_QUESTIONS, fieldQuestion, nameQuestion, type ArchieQuestions } from '../models/archieQuestions';
import { useArchieQuestions } from '../services/archieQuestions';
import { answersToSave, askedFields, isRealSchoolName, parentProblem, SPECTATOR_AGES_NOTE, type ProfileField } from '../models/profileFields';

/** Turns the Archie sign-up on. False falls back to the one-page form, as kArchieSignUpEnabled does in the app. */
export const ARCHIE_SIGN_UP = true;

export type ArchieStep = { kind: 'role' } | { kind: 'name' } | { kind: 'field'; field: ProfileField } | { kind: 'photo' };

export function archieSteps(fields: ProfileField[], askPhoto: boolean): ArchieStep[] {
  return [
    { kind: 'role' },
    { kind: 'name' },
    ...fields.map((field) => ({ kind: 'field' as const, field })),
    ...(askPhoto ? [{ kind: 'photo' as const }] : []),
  ];
}

/** The question for one step on its own, in the words the app uses too (models/archieQuestions.ts). */
export function archieAsk(step: ArchieStep, role: string | undefined, q: ArchieQuestions = ARCHIE_QUESTIONS): string {
  if (step.kind === 'role') return q.role;
  if (step.kind === 'name') return nameQuestion(q, role);
  if (step.kind === 'photo') return q.photo;
  return fieldQuestion(q, step.field, role);
}

/** What Archie says on step `index`: the one right after the name greets them by first name. */
export function archieQuestion(
  steps: ArchieStep[], index: number, role: string | undefined, name: string, q: ArchieQuestions = ARCHIE_QUESTIONS,
): string {
  const ask = archieAsk(steps[index], role, q);
  const first = name.trim().split(/\s+/)[0] ?? '';
  return steps[index - 1]?.kind === 'name' && first ? `${q.greeting.split('{name}').join(first)} ${ask}` : ask;
}

interface Saved {
  /** The role picked in the first question. */
  picked?: string | null;
  name: string;
  answers: Record<string, string>;
  index: number;
}

const storageKey = (userId: string) => `archie-sign-up:${userId}`;

function readSaved(userId: string): Saved | null {
  try {
    const raw = sessionStorage.getItem(storageKey(userId));
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

export default function ArchieSignUp({
  userId,
  role,
  subtype,
  fields: roleFields,
  askPhoto,
  initialRole,
  presetRole,
  showOrganizer,
  onPickRole,
  initialName,
  initialAnswers,
  onFinish,
}: {
  userId: string;
  role: string | undefined;
  subtype?: string | null;
  fields: ProfileField[];
  askPhoto: boolean;
  /** The role already ticked in the first question, or null for none. */
  initialRole: string | null;
  /** The role named by the button or link they came from: saved for them, without asking. */
  presetRole: string | null;
  /** Their email is on the organizer list, so Organizer is a choice too. */
  showOrganizer: boolean;
  /** Saves the role; throws with the reason when they can't have it. */
  onPickRole: (role: string) => Promise<void>;
  initialName: string;
  initialAnswers: Record<string, string>;
  /** Saves the name and answers; throws when it couldn't. */
  onFinish: (name: string, answers: Record<string, string>) => Promise<void>;
}) {
  const { questions, ready } = useArchieQuestions();
  const [saved] = useState(() => readSaved(userId));
  // A blank name kept from an earlier visit (say, after an emailed code) must
  // not hide the one Google or LinkedIn gives now.
  const [picked, setPicked] = useState<string | null>(presetRole ?? saved?.picked ?? initialRole);
  const [name, setName] = useState(() => (saved?.name ?? '').trim() || initialName);
  const [answers, setAnswers] = useState<Record<string, string>>(saved?.answers ?? initialAnswers);
  // An 8th grader is also asked for a parent's details, right after the grade.
  const fields = askedFields(roleFields, answers.grade);
  const steps = archieSteps(fields, askPhoto);
  const [index, setIndex] = useState(() => Math.min(saved?.index ?? 0, steps.length - 1));
  const [forward, setForward] = useState(true);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presetting, setPresetting] = useState(presetRole != null);
  const presetStarted = useRef(false);
  /** Where Switch role was pressed: keeping the same role goes back there. */
  const [resumeAt, setResumeAt] = useState<number | null>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  const step = steps[index];
  const last = index === steps.length - 1;
  const optional = step.kind === 'photo' || (step.kind === 'field' && !step.field.required);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(userId), JSON.stringify({ picked, name, answers, index } satisfies Saved));
    } catch {
      // Storage blocked: progress just isn't kept across a reload.
    }
  }, [userId, picked, name, answers, index]);

  // Put the cursor in an empty answer, like the app's autofocus.
  useEffect(() => {
    const el = answerRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input:not([type=hidden]):not([type=file]):not([type=radio]), textarea');
    if (el && !el.value) el.focus();
  }, [index]);

  /** Why the current answer can't go on, or null. */
  const problem = (): string | null => {
    if (step.kind === 'role') return picked ? null : 'Pick the one that fits you best.';
    if (step.kind === 'name') return name.trim() ? null : 'Please enter your name.';
    if (step.kind === 'photo') return null;
    const f = step.field;
    const v = (answers[f.key] ?? '').trim();
    if (f.required && !v) return f.key === 'phone' ? 'Mobile number is required.' : `Please answer "${f.label}".`;
    if (f.schoolPicker && v && !isRealSchoolName(v)) return "Type your school's full name.";
    return parentProblem(f, v);
  };

  const go = (to: number) => {
    setForward(to > index);
    setError(null);
    setIndex(to);
  };

  // Save the role they came with and skip its question. One they can't have
  // leaves them on the question, with the reason.
  useEffect(() => {
    if (!presetRole || presetStarted.current) return;
    presetStarted.current = true;
    onPickRole(presetRole)
      .then(
        () => setIndex((i) => (saved?.picked === presetRole ? Math.max(i, 1) : 1)),
        (e: unknown) => {
          setIndex(0);
          setError(e instanceof Error ? e.message : 'Could not save that. Please try again.');
        },
      )
      .finally(() => setPresetting(false));
  }, [presetRole, onPickRole, saved]);

  const next = async (skip = false) => {
    if (busy || photoBusy) return;
    if (skip) {
      if (step.kind === 'field') setAnswers((a) => ({ ...a, [step.field.key]: '' }));
      if (step.kind === 'photo') setAnswers((a) => ({ ...a, photo_url: '' }));
    } else {
      const p = problem();
      if (p) return setError(p);
    }
    if (step.kind === 'role' && picked) {
      setBusy(true);
      setError(null);
      try {
        await onPickRole(picked);
      } catch (e) {
        return setError(e instanceof Error ? e.message : 'Could not save that. Please try again.');
      } finally {
        setBusy(false);
      }
      const resume = picked === role ? resumeAt : null;
      setResumeAt(null);
      return go(resume ?? index + 1);
    }
    if (!last) return go(index + 1);
    setBusy(true);
    setError(null);
    const out = answersToSave(fields, answers);
    if (skip && step.kind === 'field') out[step.field.key] = '';
    if (askPhoto) out.photo_url = skip && step.kind === 'photo' ? '' : answers.photo_url ?? '';
    try {
      await onFinish(name.trim(), out);
      try {
        sessionStorage.removeItem(storageKey(userId));
      } catch {
        // Nothing kept to clear.
      }
    } catch {
      setError('Could not save your profile. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void next();
  };

  if (presetting) {
    return (
      <div role="status" aria-label="One moment" className="flex justify-center py-24">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  const joining = step.kind === 'role' ? undefined : roleByName(role);

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <style>{STEP_CSS}</style>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0 || busy}
          aria-label="Back"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <SignUpProgress role={role} subtype={subtype} stage="questions" question={index} grade={answers.grade} className="flex-1" />
      </div>
      {joining && (
        <p className="mt-2 flex flex-wrap items-center justify-center gap-x-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <joining.icon aria-hidden className="h-4 w-4" />
            Signing up as {roleWithArticle(joining.name)}
          </span>
          <button
            type="button"
            onClick={() => { setResumeAt(index); go(0); }}
            disabled={busy || photoBusy}
            className="rounded-md px-1.5 py-2 font-semibold text-primary underline underline-offset-4 hover:text-foreground disabled:opacity-60"
          >
            Switch role
          </button>
        </p>
      )}

      <form onSubmit={submit} noValidate className="mt-4 sm:mt-6">
        <div key={index} className={cn('archie-step', forward ? 'archie-step-in' : 'archie-step-back')}>
          <ArchieSays text={archieQuestion(steps, index, role, name, questions)} ready={ready} />
          <div ref={answerRef} className="mt-6 [&_input]:h-14 [&_input]:text-lg [&_label]:text-[15px] [&_select]:h-14 [&_select]:text-lg [&_textarea]:text-lg">
            {step.kind === 'role' && (
              <RolePicker
                value={picked}
                onChange={(r) => { setPicked(r); setError(null); }}
                showOrganizer={showOrganizer}
                disabled={busy}
              />
            )}
            {step.kind === 'name' && (
              <Input
                aria-label="Full name"
                autoComplete="name"
                placeholder="Your full name"
                value={name}
                disabled={busy}
                onChange={(e) => { setName(e.target.value); setError(null); }}
                className="rounded-xl bg-secondary/40"
              />
            )}
            {step.kind === 'field' && (
              <>
                <ProfileFieldInput
                  field={step.field}
                  value={answers[step.field.key] ?? ''}
                  onChange={(v) => { setAnswers((a) => ({ ...a, [step.field.key]: v })); setError(null); }}
                />
                {role === 'attendee' && step.field.key === 'school' && (
                  <p className="mt-4 flex gap-2 rounded-xl bg-secondary/60 px-3.5 py-3 text-sm">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                    {SPECTATOR_AGES_NOTE}
                  </p>
                )}
              </>
            )}
            {step.kind === 'photo' && (
              <ExpertPhotoInput
                value={answers.photo_url ?? ''}
                onChange={(url) => setAnswers((a) => ({ ...a, photo_url: url }))}
                onBusyChange={setPhotoBusy}
                returnPath="/profile"
                autoImport
              />
            )}
          </div>
        </div>

        {/* On a phone Continue stays in view under a long list of answers. */}
        <div className="mt-8 space-y-2 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-6 max-sm:mt-4 max-sm:bg-background max-sm:px-6 max-sm:pb-5 max-sm:pt-3">
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <button type="submit" disabled={busy || photoBusy || (step.kind === 'role' && !picked)} className={AUTH_BUTTON_GO}>
            {busy
              ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              : 'Continue'}
          </button>
          {optional && (
            <button
              type="button"
              onClick={() => void next(true)}
              disabled={busy || photoBusy}
              className="mx-auto block py-2 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {step.kind === 'photo' ? 'Skip for now' : 'Skip'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

// The step slide, as in the app. Off under reduced motion.
const STEP_CSS = `
@keyframes archie-step-in { from { opacity: 0; transform: translateX(25%); } to { opacity: 1; transform: none; } }
@keyframes archie-step-back { from { opacity: 0; transform: translateX(-25%); } to { opacity: 1; transform: none; } }
.archie-step-in { animation: archie-step-in 360ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.archie-step-back { animation: archie-step-back 360ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@media (prefers-reduced-motion: reduce) {
  .archie-step-in, .archie-step-back { animation: none; }
}
`;
