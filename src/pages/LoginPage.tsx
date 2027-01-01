// The one way in, for everyone (Dec 26, 2026): Google, Apple or email. Nobody
// says who they are or whether they are new. A new account picks its role in
// the first sign-up question (ProfileSetupPage); a finished one goes Home.
//
// /login/:role is the same page from a link that names a role ("sign up as an
// expert"). Its heading names the role, and a new account gets that role without
// being asked (it can switch during sign-up). Signed in as something else, it
// offers Change role.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Info, Loader2, XCircle } from '@/components/icons';
import { Input } from '@/components/ui/input';
import AppleSignInButton from '../components/AppleSignInButton';
import { AUTH_BUTTON_GO } from '../components/authButton';
import BackButton from '../components/BackButton';
import BrandMark from '../components/BrandMark';
import ChangeRolePanel from '../components/ChangeRolePanel';
import EafLogo, { EAF_HOME_URL, EAF_VOLUNTEER_URL } from '../components/EafLogo';
import GoogleSignInButton from '../components/GoogleSignInButton';
import SummitLogo from '../components/SummitLogo';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { isValidEmail } from '../lib/email';
import { isEmailCodeSignInEnabled } from '../lib/emailCodeSignIn';
import { usePageMeta } from '../lib/pageMeta';
import { pendingPage, pendingReturn } from '../lib/returnAfterSignUp';
import { isSupabaseConfigured } from '../lib/supabase';
import { AGREEMENT_EMAILS, PRIVACY_DRAFT, PRIVACY_PATH } from '../models/privacy';
import { roleWithArticle, SIGN_IN_ROLES } from '../models/roles';
import {
  isTestAccount,
  needsProfileSetup,
  sendSignInCode,
  setRoleHint,
  signInWithTestAccount,
  verifySignInCode,
} from '../services/auth';

/** `password` is for test accounts, which type a shared password instead of a code. */
type Step = 'choose' | 'code' | 'password';

const LOGO_LINK = 'rounded-full outline-none transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-emerald focus-visible:ring-offset-4 focus-visible:ring-offset-background motion-reduce:transition-none';
const INPUT = 'h-14 rounded-[16px] border-2 bg-card text-lg';
const QUIET = 'mx-auto block py-1.5 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60';

/** The Summit's logo and the foundation's, side by side, each opening its own homepage (not /home: signed out, that is this page). */
function LoginLogos({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-5 ${className}`}>
      <Link to="/" aria-label="Emerald Summit, back to home" className={LOGO_LINK}>
        <SummitLogo className="h-24 w-24 sm:h-28 sm:w-28" />
      </Link>
      <a href={EAF_HOME_URL} target="_blank" rel="noopener noreferrer" aria-label="Emerald Academic Foundation (opens in a new tab)" className={LOGO_LINK}>
        <span className="block h-24 w-24 overflow-hidden rounded-full bg-white p-1 sm:h-28 sm:w-28"><EafLogo alt="Emerald Academic Foundation" /></span>
      </a>
    </div>
  );
}

export default function LoginPage() {
  const { role: roleName } = useParams();
  const role = SIGN_IN_ROLES.find((r) => r.name === roleName);
  const navigate = useNavigate();
  const { session, profile, signInError, clearSignInError } = useAuth();

  const [step, setStep] = useState<Step>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  usePageMeta({
    title: 'Sign in | Emerald Summit 2027',
    description: 'Sign in or create an account for Emerald Summit 2027.',
    path: '/login',
  });

  const signedIn = session != null;
  // Also for someone signed in who left sign-up unfinished and now picked another role.
  useEffect(() => {
    // Back from a sign-in that failed, the role they picked before it still counts.
    if (role || (!signedIn && !signInError)) setRoleHint(role?.name ?? null);
  }, [role?.name, signedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (step !== 'choose') field.current?.focus();
  }, [step]);

  // Signed in already. Home sends an unfinished account on to its questions.
  const changing = signedIn && role != null && profile != null && !needsProfileSetup(profile) && profile.role !== role.name;
  if (signedIn && !changing && step === 'choose') return <Navigate to="/home" replace />;

  const goHome = () => navigate('/home', { replace: true });
  const address = email.trim().toLowerCase();

  /** Runs one step at a time, and says why when it can't. */
  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    clearSignInError();
    try {
      await task();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === 'choose' && !isValidEmail(address)) {
      toast.error('Enter a valid email address.');
      field.current?.focus();
      return;
    }
    void run(async () => {
      if (step === 'choose') {
        if (await isTestAccount(address)) return setStep('password');
        await sendSignInCode(address);
        setStep('code');
      } else if (step === 'code') {
        await verifySignInCode(address, code.trim());
        goHome();
      } else {
        await signInWithTestAccount(address, password);
        goHome();
      }
    });
  };

  const resend = () => run(async () => {
    await sendSignInCode(address);
    setCode('');
    toast.success('Sent. Use the newest code.');
  });

  const back = () => {
    if (step === 'choose') return navigate(signedIn ? '/home' : '/');
    setCode('');
    setPassword('');
    setStep('choose');
  };

  // Sent here from a track's Add to my day, or from Pick your tracks.
  const track = signedIn ? null : pendingReturn();
  const returnNote = track
    ? <>Then we’ll take you back to <span className="font-semibold">{track.title || 'your track'}</span>.</>
    : !signedIn && pendingPage() != null ? 'Then we’ll take you back to pick your tracks.' : null;

  // Organizers and test accounts use email, so their link keeps it even if codes are switched off.
  const offerEmail = isEmailCodeSignInEnabled || role?.name === 'admin';
  const ready = step === 'code' ? code.length >= 6 : password !== '';

  return (
    <main className="relative flex min-h-svh flex-col bg-background px-5 pb-8 pt-5 sm:px-8 sm:pt-8">
      <div className="flex items-center justify-between">
        <BackButton onClick={back}>Back</BackButton>
        <ThemeToggle className="rounded-xl border border-border bg-card" />
      </div>

      <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-6">
        {signInError && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-[16px] border-2 border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
            {signInError}
          </div>
        )}

        {changing ? (
          <>
            <h1 className="mb-5 font-display text-3xl font-bold tracking-tight">Change your role</h1>
            <ChangeRolePanel role={role} />
          </>
        ) : step === 'choose' ? (
          <>
            <LoginLogos className="auth-pop" />
            <h1 className="auth-pop mt-5 text-center font-display text-[32px] font-bold leading-tight tracking-tight sm:text-4xl" style={{ animationDelay: '80ms' }}>
              {role ? `Sign up as ${roleWithArticle(role.name)}` : 'Welcome to the Summit'}
            </h1>
            <p className="auth-pop mt-2 text-center text-[15px] text-muted-foreground" style={{ animationDelay: '130ms' }}>
              {role ? 'Already have an account? Sign in the same way.' : 'Sign in or create an account.'}
            </p>
            {role?.name === 'volunteer' && (
              <p className="auth-pop mt-4 flex items-start gap-2.5 rounded-[16px] bg-primary/10 px-4 py-3 text-sm" style={{ animationDelay: '160ms' }}>
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  Parent or community member?{' '}
                  <a href={EAF_VOLUNTEER_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">
                    Sign up with EAF first<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  , then come back here.
                </span>
              </p>
            )}
            {returnNote && (
              <p className="auth-pop mt-4 flex items-start gap-2.5 rounded-[16px] bg-primary/10 px-4 py-3 text-sm" style={{ animationDelay: '160ms' }}>
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{returnNote}</span>
              </p>
            )}
            <div className="mt-7 space-y-3">
              <div className="auth-pop" style={{ animationDelay: '190ms' }}>
                <GoogleSignInButton disabled={busy} onStart={clearSignInError} onSignedIn={goHome} />
              </div>
              <div className="auth-pop empty:hidden" style={{ animationDelay: '250ms' }}>
                <AppleSignInButton disabled={busy} onStart={clearSignInError} onSignedIn={goHome} />
              </div>
            </div>
            {offerEmail && (
              <form onSubmit={submit} noValidate className="auth-pop" style={{ animationDelay: '310ms' }}>
                <div className="my-5 flex items-center gap-3 text-sm font-medium text-muted-foreground">
                  <span className="h-0.5 flex-1 rounded-full bg-border" />
                  or
                  <span className="h-0.5 flex-1 rounded-full bg-border" />
                </div>
                <Input ref={field} aria-label="Email" type="email" inputMode="email" autoComplete="email" placeholder="Your email" value={email} disabled={busy} onChange={(e) => setEmail(e.target.value)} className={INPUT} />
                <button type="submit" disabled={!isSupabaseConfigured || busy} className={`mt-3 ${AUTH_BUTTON_GO}`}>
                  {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="One moment" /> : 'Continue with email'}
                </button>
              </form>
            )}
          </>
        ) : (
          <form key={step} onSubmit={submit} noValidate className="auth-slide">
            <LoginLogos />
            <h1 className="mt-5 text-center font-display text-[32px] font-bold leading-tight tracking-tight sm:text-4xl">
              {step === 'code' ? 'Check your email' : 'Test account'}
            </h1>
            <p role="status" className="mt-2 break-words text-center text-[15px] text-muted-foreground">
              {step === 'code' ? 'Type the code we sent to ' : 'Type the password for '}
              <span className="font-semibold text-foreground">{address}</span>
            </p>
            <div className="mt-6">
              {step === 'code' && (
                <Input ref={field} aria-label="Sign-in code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} disabled={busy} onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))} className={`${INPUT} text-center text-2xl font-bold tracking-[0.3em]`} />
              )}
              {step === 'password' && (
                <Input ref={field} aria-label="Password" type="password" autoComplete="current-password" value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} className={INPUT} />
              )}
            </div>
            <button type="submit" disabled={!isSupabaseConfigured || !ready || busy} className={`mt-5 ${AUTH_BUTTON_GO}`}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="One moment" /> : 'Continue'}
            </button>
            {step === 'code' && (
              <div className="mt-3">
                <button type="button" disabled={busy} onClick={() => void resend()} className={QUIET}>Send a new code</button>
              </div>
            )}
          </form>
        )}

        {!changing && (
          <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
            By continuing, you agree {!PRIVACY_DRAFT && <>to our <Link to={PRIVACY_PATH} className="underline underline-offset-4">Privacy Policy</Link> and </>}{AGREEMENT_EMAILS}.
          </p>
        )}
      </div>

      {/* The sign-in steps have both logos at the top. */}
      {changing && (
        <div className="flex justify-center">
          <BrandMark logoClassName="h-9 w-9" />
        </div>
      )}
    </main>
  );
}
