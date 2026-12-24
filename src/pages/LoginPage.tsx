import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2, Lock, Mail, ShieldCheck } from '@/components/icons';
import { toast } from 'sonner';
import { AGREEMENT_EMAILS, PRIVACY_DRAFT, PRIVACY_PATH } from '../models/privacy';
import { SIGN_IN_ROLES } from '../models/roles';
import { useAuth } from '../context/AuthContext';
import {
  isTestAccount,
  sendSignInCode,
  signInWithTestAccount,
  verifySignInCode,
} from '../services/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { isValidEmail } from '../lib/email';
import { isEmailCodeSignInEnabled } from '../lib/emailCodeSignIn';
import GoogleSignInButton from '../components/GoogleSignInButton';
import LinkedInSignInButton from '../components/LinkedInSignInButton';
import ChangeRolePanel from '../components/ChangeRolePanel';
import AuthLayout, { AUTH_ENTER, authStagger } from '../components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** Router state that can prefill the email box. */
export interface LoginLocationState {
  email?: string;
}

export default function LoginPage() {
  const { role: roleName } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const role = SIGN_IN_ROLES.find((r) => r.name === roleName);
  const { session, profile, clearSignInError } = useAuth();
  const signedInRole = session ? ((profile?.role as string | undefined) ?? null) : null;

  const incoming = (location.state as LoginLocationState | null) ?? {};
  const [email, setEmail] = useState(incoming.email ?? '');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  // Test accounts (when isDevLoginEnabled is on) type the shared password instead of a code.
  const [testAccount, setTestAccount] = useState(false);
  const [password, setPassword] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  if (!role) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="text-center">
          <p className="text-muted-foreground">Unknown role.</p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => navigate('/home')}
          >
            Back
          </Button>
        </div>
      </div>
    );
  }

  // Already signed in as this role: nothing to sign in to.
  if (signedInRole === role.name) {
    return <Navigate to="/home" replace />;
  }

  // Sign up and Sign in do the same thing, so nobody has to know which one they
  // need: a new email gets an account, an account that hasn't finished sign-up
  // gets the sign-up questions (useRequireProfile sends it to /profile), and a
  // finished one goes Home. Only the wording differs. Admins and test accounts
  // use "Organizer sign in" (role admin).
  const isOrganizer = role.name === 'admin';
  const signingUp = !isOrganizer && searchParams.get('mode') === 'signup';
  // The email box is off on role pages for now; organizers (and test
  // accounts) keep it.
  const showEmailCode = isEmailCodeSignInEnabled || isOrganizer;

  const switchMode = (toSignUp: boolean) => {
    setCodeSent(false);
    setCode('');
    setSearchParams(toSignUp ? { mode: 'signup' } : {}, { replace: true });
  };

  const goHome = () => navigate('/home', { replace: true });

  const handleEmail = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!isValidEmail(trimmed) || isChecking) return;
    setIsChecking(true);
    clearSignInError();
    try {
      if (testAccount) {
        await signInWithTestAccount(trimmed, password);
        setPassword('');
        goHome();
      } else if (codeSent) {
        await verifySignInCode(trimmed, code.trim());
        goHome();
      } else if (await isTestAccount(trimmed)) {
        setTestAccount(true);
      } else {
        await sendSignInCode(trimmed, role.name);
        setCodeSent(true);
        toast.success('Check your email for a sign-in code.');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      setIsChecking(false);
    }
  };

  const leaveTestAccount = () => {
    setTestAccount(false);
    setPassword('');
  };

  const needsList = role.name === 'volunteer' || role.name === 'admin';
  const heading = isOrganizer
    ? 'Organizer sign in'
    : signingUp ? `Sign up as ${role.label}` : `Sign in as ${role.label}`;

  return (
    <AuthLayout
      accent={role.color}
      icon={role.icon}
      eyebrow={signingUp ? 'Sign up' : 'Sign in'}
      title={isOrganizer ? 'Organizer' : role.label}
      onBack={() => navigate('/roles')}
    >
      <div className="space-y-7">
        <header style={authStagger(1)} className={AUTH_ENTER}>
          <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-[44px]">
            {heading}
          </h1>
          {signingUp && (
            <p className="mt-3 text-[15px] text-muted-foreground">
              {role.name === 'expert'
                ? showEmailCode
                  ? 'Continue with LinkedIn, Google or your email, then tell us a bit about yourself.'
                  : 'Continue with LinkedIn or Google, then tell us a bit about yourself.'
                : showEmailCode
                  ? 'Continue with Google or your email, then tell us a bit about yourself.'
                  : 'Continue with Google, then tell us a bit about yourself.'}
            </p>
          )}
          {isOrganizer && (
            <p className="mt-3 text-[15px] text-muted-foreground">
              For Summit organizers and test accounts.
            </p>
          )}
          {!signingUp && !showEmailCode && (
            <p className="mt-3 text-[15px] text-muted-foreground">
              {role.name === 'expert'
                ? 'Continue with LinkedIn or Google, using the email on your account.'
                : 'Continue with Google, using the email on your account.'}
            </p>
          )}
        </header>

        {signedInRole && (
          <div style={authStagger(2)} className={AUTH_ENTER}>
            <ChangeRolePanel role={role} />
          </div>
        )}

        <div style={authStagger(3)} className={cn(AUTH_ENTER, 'space-y-3')}>
          {/* Experts can bring their name and photo from LinkedIn, so it comes first. */}
          {role.name === 'expert' && (
            <LinkedInSignInButton
              roleName={role.name}
              disabled={isChecking}
              onStart={clearSignInError}
            />
          )}
          {/* New accounts get this role (the allowlist decides volunteer/admin). */}
          <GoogleSignInButton
            roleName={role.name}
            disabled={isChecking}
            onStart={clearSignInError}
            onSignedIn={goHome}
          />
          {showEmailCode && <>
          <div className="py-1 text-center text-xs text-muted-foreground">or use your email</div>
          <form onSubmit={handleEmail} className="space-y-3">
            <label htmlFor="login-email" className="block text-[13px] font-medium">Email</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="login-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} disabled={codeSent || testAccount || isChecking} onChange={(e) => setEmail(e.target.value)} className="h-12 rounded-xl bg-card pl-10 text-[15px]" />
            </div>
            {testAccount && <>
              <label htmlFor="login-password" className="block text-[13px] font-medium">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="login-password" type="password" autoComplete="current-password" autoFocus value={password} disabled={isChecking} onChange={(e) => setPassword(e.target.value)} className="h-12 rounded-xl bg-card pl-10 text-[15px]" />
              </div>
              <p role="status" className="text-xs text-muted-foreground">{email} is a test account. Enter the test account password.</p>
            </>}
            {codeSent && <>
              <label htmlFor="login-code" className="block text-[13px] font-medium">Sign-in code</label>
              <Input id="login-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" minLength={6} maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))} className="h-12 rounded-xl bg-card text-[15px]" />
              <p role="status" className="text-xs text-muted-foreground">Enter the code sent to {email}.</p>
            </>}
            <Button type="submit" className="h-12 w-full rounded-xl bg-navy text-[15px] font-semibold text-white hover:bg-navy-bright dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90" disabled={!isSupabaseConfigured || !isValidEmail(email) || isChecking || (codeSent && code.length < 6) || (testAccount && password === '')}>
              {isChecking ? <Loader2 className="h-5 w-5 animate-spin" /> : testAccount ? 'Sign in' : codeSent ? 'Verify and sign in' : 'Send sign-in code'}
            </Button>
            {testAccount && <button type="button" onClick={leaveTestAccount} disabled={isChecking} className="text-xs font-medium text-muted-foreground underline">Use a different email</button>}
            {codeSent && <button type="button" onClick={() => { setCodeSent(false); setCode(''); }} className="text-xs font-medium text-muted-foreground underline">Use another email or resend code</button>}
          </form>
          </>}
          {!isOrganizer && (
            <p className="pt-1 text-center text-[13px] text-muted-foreground">
              {signingUp ? 'Already have an account? ' : 'New to the Summit? '}
              <button type="button" onClick={() => switchMode(!signingUp)} className="font-semibold text-foreground underline underline-offset-4">
                {signingUp ? 'Sign in' : 'Sign up'}
              </button>
            </p>
          )}
          {!isOrganizer && (
            <p className="text-center text-[12.5px] leading-relaxed text-muted-foreground">
              By continuing, you agree {!PRIVACY_DRAFT && <>to our <Link to={PRIVACY_PATH} className="underline underline-offset-4">Privacy Policy</Link> and </>}{AGREEMENT_EMAILS}.
            </p>
          )}
          {needsList && <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-muted-foreground"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: role.color }} />{role.label}s need their sign-in email on the Summit team's {role.label.toLowerCase()} list.</p>}
          {role.name === 'expert' && <p className="text-[12.5px] leading-relaxed text-muted-foreground">After signing up, experts apply for BeAMentor clearance, and a Summit organizer verifies their expert profile.</p>}
        </div>

      </div>
    </AuthLayout>
  );
}
