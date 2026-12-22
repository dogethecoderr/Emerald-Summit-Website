// Sign-up with Archie asking one question per screen (Dec 20, 2026), the same
// as the app's lib/screens/auth/archie_onboarding_screen.dart: a progress bar
// with a back arrow, Archie hopping in with the question typing itself out in
// a speech bubble, one answer, and a big Continue. Optional questions can be
// skipped. The first question asks for the full name (filled in from Google or
// LinkedIn); the next one greets them by first name. An expert ends with a
// headshot. The role was picked before sign-in, so it is not asked here.
//
// ProfileSetupPage shows this for a new account; Change role and the gates
// still use its form. Progress is kept in sessionStorage, so leaving to
// connect LinkedIn for the headshot and coming back picks up where they were.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, Info } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import ExpertPhotoInput from './ExpertPhotoInput';
import ProfileFieldInput from './ProfileFieldInput';
import { isRealSchoolName, SPECTATOR_AGES_NOTE, type ProfileField } from '../models/profileFields';

/** Turns the Archie sign-up on. False falls back to the one-page form, as kArchieSignUpEnabled does in the app. */
export const ARCHIE_SIGN_UP = true;

export type ArchieStep = { kind: 'name' } | { kind: 'field'; field: ProfileField } | { kind: 'photo' };

export function archieSteps(fields: ProfileField[], askPhoto: boolean): ArchieStep[] {
  return [
    { kind: 'name' },
    ...fields.map((field) => ({ kind: 'field' as const, field })),
    ...(askPhoto ? [{ kind: 'photo' as const }] : []),
  ];
}

/** The question for one step on its own: the app's words, except the headshot step doesn't say "of the app". */
export function archieAsk(step: ArchieStep, role: string | undefined): string {
  if (step.kind === 'name') {
    return "Hi there! Let's get your experience for the Emerald Summit '27 started. What is your full name?";
  }
  if (step.kind === 'photo') {
    return "Add a headshot so students can recognize you. You can skip this and add one later in the 'Edit profile' section.";
  }
  const f = step.field;
  switch (f.key) {
    case 'school':
      return role === 'attendee'
        ? "Which school is your student at? If you're a student, pick your own."
        : 'Which school do you go to?';
    case 'grade': return 'What grade are you in?';
    case 'phone':
      return f.required
        ? "What's your mobile number? Organizers use it on Summit day."
        : 'Want to add a mobile number? It is optional.';
    case 'student_id': return 'Do you have a student ID? It is optional.';
    case 'title': return "What's your job title?";
    case 'company': return 'Where do you work?';
    case 'expertise': return "What's your area of expertise?";
    case 'bio': return 'Tell students about yourself. Please enter your bio.';
    default: return f.label;
  }
}

/** What Archie says on step `index`: the one right after the name greets them by first name. */
export function archieQuestion(steps: ArchieStep[], index: number, role: string | undefined, name: string): string {
  const ask = archieAsk(steps[index], role);
  const first = name.trim().split(/\s+/)[0] ?? '';
  return index === 1 && first ? `Hi ${first}! ${ask}` : ask;
}

interface Saved {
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

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** Archie with a speech bubble. Archie hops in and breathes; the question types itself out. */
function ArchieSays({ text }: { text: string }) {
  const still = reduceMotion();
  const [shown, setShown] = useState(still ? text.length : 0);
  useEffect(() => {
    if (still) return setShown(text.length);
    setShown(0);
    let n = 0;
    let timer = 0;
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        n += 1;
        setShown(n);
        if (n >= text.length) window.clearInterval(timer);
      }, 18);
    }, 180);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [text, still]);
  return (
    <div className="flex items-end gap-2">
      <img src="/archie.png" alt="Archie" width={104} height={104} className="archie-hop h-[104px] w-[104px] shrink-0 select-none" draggable={false} />
      <p
        className="mb-8 flex-1 rounded-[18px] rounded-bl-[4px] border border-border bg-secondary/60 px-4 py-3.5 text-[17px] font-semibold leading-snug"
        aria-live="polite"
      >
        {/* The whole text is laid out so the bubble doesn't grow as it types; the rest is clear. */}
        <span>{text.slice(0, shown)}</span>
        <span className="text-transparent">{text.slice(shown)}</span>
      </p>
    </div>
  );
}

export default function ArchieSignUp({
  userId,
  role,
  fields,
  askPhoto,
  initialName,
  initialAnswers,
  onFinish,
}: {
  userId: string;
  role: string | undefined;
  fields: ProfileField[];
  askPhoto: boolean;
  initialName: string;
  initialAnswers: Record<string, string>;
  /** Saves the name and answers; throws when it couldn't. */
  onFinish: (name: string, answers: Record<string, string>) => Promise<void>;
}) {
  const steps = archieSteps(fields, askPhoto);
  const [saved] = useState(() => readSaved(userId));
  // A blank name kept from an earlier visit (say, after an emailed code) must
  // not hide the one Google or LinkedIn gives now.
  const [name, setName] = useState(() => (saved?.name ?? '').trim() || initialName);
  const [answers, setAnswers] = useState<Record<string, string>>(saved?.answers ?? initialAnswers);
  const [index, setIndex] = useState(() => Math.min(saved?.index ?? 0, steps.length - 1));
  const [forward, setForward] = useState(true);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  const step = steps[index];
  const last = index === steps.length - 1;
  const optional = step.kind === 'photo' || (step.kind === 'field' && !step.field.required);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(userId), JSON.stringify({ name, answers, index }));
    } catch {
      // Storage blocked: progress just isn't kept across a reload.
    }
  }, [userId, name, answers, index]);

  // Put the cursor in an empty answer, like the app's autofocus.
  useEffect(() => {
    const el = answerRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input:not([type=hidden]):not([type=file]), textarea');
    if (el && !el.value) el.focus();
  }, [index]);

  /** Why the current answer can't go on, or null. */
  const problem = (): string | null => {
    if (step.kind === 'name') return name.trim() ? null : 'Please enter your name.';
    if (step.kind === 'photo') return null;
    const f = step.field;
    const v = (answers[f.key] ?? '').trim();
    if (f.required && !v) return f.key === 'phone' ? 'Mobile number is required.' : `Please answer "${f.label}".`;
    if (f.schoolPicker && v && !isRealSchoolName(v)) return "Type your school's full name.";
    return null;
  };

  const go = (to: number) => {
    setForward(to > index);
    setError(null);
    setIndex(to);
  };

  const next = async (skip = false) => {
    if (busy || photoBusy) return;
    if (skip) {
      if (step.kind === 'field') setAnswers((a) => ({ ...a, [step.field.key]: '' }));
      if (step.kind === 'photo') setAnswers((a) => ({ ...a, photo_url: '' }));
    } else {
      const p = problem();
      if (p) return setError(p);
    }
    if (!last) return go(index + 1);
    setBusy(true);
    setError(null);
    const out: Record<string, string> = Object.fromEntries(fields.map((f) => [f.key, answers[f.key] ?? '']));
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
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void next();
  };

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <style>{ARCHIE_CSS}</style>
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
        <div
          role="progressbar"
          aria-label="Sign-up progress"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={index + 1}
          className="h-3 flex-1 overflow-hidden rounded-full bg-secondary"
        >
          <div
            className="h-full rounded-full bg-emerald transition-[width] duration-[420ms] ease-out motion-reduce:transition-none"
            style={{ width: `${((index + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>

      <form onSubmit={submit} noValidate className="mt-6">
        <div key={index} className={cn('archie-step', forward ? 'archie-step-in' : 'archie-step-back')}>
          <ArchieSays text={archieQuestion(steps, index, role, name)} />
          <div ref={answerRef} className="mt-6 [&_input]:h-14 [&_input]:text-lg [&_label]:text-[15px] [&_select]:h-14 [&_select]:text-lg [&_textarea]:text-lg">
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
          {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        </div>

        <div className="mt-8 space-y-2">
          <Button
            type="submit"
            disabled={busy || photoBusy}
            className="glow-emerald h-14 w-full rounded-2xl bg-primary text-base font-extrabold hover:bg-emerald"
          >
            {busy
              ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              : last ? 'Finish' : 'Continue'}
          </Button>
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

// Archie's hop and breath, and the step slide, as in the app. Off under reduced motion.
const ARCHIE_CSS = `
@keyframes archie-hop {
  0% { transform: translateY(24px) scale(0.85); opacity: 0; }
  45% { transform: translateY(-6px) scale(1.03); opacity: 1; }
  70% { transform: translateY(2px) scale(0.99); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes archie-breathe {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-3px) scale(1.02); }
}
@keyframes archie-step-in { from { opacity: 0; transform: translateX(25%); } to { opacity: 1; transform: none; } }
@keyframes archie-step-back { from { opacity: 0; transform: translateX(-25%); } to { opacity: 1; transform: none; } }
.archie-hop {
  transform-origin: bottom center;
  animation: archie-hop 620ms cubic-bezier(0.34, 1.56, 0.64, 1) both, archie-breathe 2400ms ease-in-out 620ms infinite;
}
.archie-step-in { animation: archie-step-in 360ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.archie-step-back { animation: archie-step-back 360ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@media (prefers-reduced-motion: reduce) {
  .archie-hop, .archie-step-in, .archie-step-back { animation: none; }
}
`;
