import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from '@/components/icons';
import { cn } from '@/lib/utils';
import GoogleIcon from './GoogleIcon';
import { AUTH_BUTTON_PLAIN } from './authButton';
import { useTheme } from '../context/ThemeContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { GOOGLE_WEB_CLIENT_ID, loadGoogleIdentity, makeNonce } from '../lib/googleIdentity';
import { signInWithGoogle, signInWithGoogleIdToken } from '../services/auth';

interface Props {
  /** Another sign-in is running; the button can't be used. */
  disabled?: boolean;
  /** Called before Google sign-in starts, so the page can clear old errors. */
  onStart?: () => void;
  /** Called once Supabase has a session. If the page stays put (e.g. it signed
   * the account out again), the button resets once this settles. */
  onSignedIn: () => void | Promise<void>;
}

/** Google draws its button at most 40px high; this makes it as big as the others. */
const GOOGLE_SCALE = 1.3;

/**
 * Google's own "Continue with Google" button. Its popup names this website, not
 * the Supabase project URL, and nothing leaves the page. It can't be restyled,
 * so it is drawn a little larger inside a frame like the other buttons', and
 * the frame hides its thin border. If Google's script can't load, it falls
 * back to the redirect sign-in.
 */
export default function GoogleSignInButton({ disabled, onStart, onSignedIn }: Props) {
  const { theme } = useTheme();
  const slot = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'loading' | 'google' | 'fallback'>(
    isSupabaseConfigured ? 'loading' : 'fallback',
  );
  const [busy, setBusy] = useState(false);
  // Bumped after a failed attempt so the button is set up again with a new nonce.
  const [attempt, setAttempt] = useState(0);

  // The Google callback is registered once per setup; read the latest props.
  const latest = useRef({ onStart, onSignedIn });
  latest.current = { onStart, onSignedIn };

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    (async () => {
      const api = await loadGoogleIdentity();
      if (cancelled) return;
      if (!api || !slot.current) {
        setMode('fallback');
        return;
      }
      const nonce = await makeNonce();
      if (cancelled || !slot.current) return;
      api.initialize({
        client_id: GOOGLE_WEB_CLIENT_ID,
        nonce: nonce.hashed,
        ux_mode: 'popup',
        context: 'signin',
        itp_support: true,
        callback: async ({ credential }) => {
          if (!credential) {
            toast.error("Google sign-in didn't finish. Try again, or use your email.");
            return;
          }
          latest.current.onStart?.();
          setBusy(true);
          try {
            await signInWithGoogleIdToken(credential, nonce.raw);
            await latest.current.onSignedIn();
            // Still here: back to a usable button, set up again with a fresh nonce.
            setBusy(false);
            setAttempt((n) => n + 1);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : String(error));
            setBusy(false);
            setAttempt((n) => n + 1);
          }
        },
      });
      slot.current.replaceChildren();
      // The slot is hidden until now, so measure the wrapper. Google allows 200–400px.
      const available = slot.current.parentElement?.offsetWidth || 400;
      const width = Math.round(Math.min(400, Math.max(200, available / GOOGLE_SCALE)));
      api.renderButton(slot.current, {
        type: 'standard',
        theme: theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'center',
        width,
      });
      setMode('google');
    })();
    return () => {
      cancelled = true;
    };
  }, [theme, attempt]);

  const redirect = async () => {
    onStart?.();
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };

  return (
    <div>
      <span role="status" className="sr-only">{busy ? 'Signing in with Google' : ''}</span>
      {(busy || mode === 'fallback') && (
        <button type="button" className={AUTH_BUTTON_PLAIN} disabled={!isSupabaseConfigured || disabled || busy} onClick={redirect}>
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon size={20} />}
          {busy ? 'Signing in with Google…' : 'Continue with Google'}
        </button>
      )}
      {mode === 'loading' && !busy && (
        <div aria-hidden className="h-[54px] w-full animate-pulse rounded-[16px] bg-muted" />
      )}
      {/* Google draws its button in here (an iframe); kept mounted so it isn't redrawn.
          colorScheme 'light': in dark mode the page says color-scheme dark, and the
          browser then paints an opaque white backing behind Google's iframe (which
          is light). Matching it keeps the iframe transparent; the button's own
          colours come from the theme option above. */}
      <div
        className={cn(
          'flex h-[54px] w-full items-center justify-center overflow-hidden rounded-[16px] border-2 border-b-4 border-border bg-white transition-[transform,border-width] duration-100 active:translate-y-0.5 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background dark:bg-[#202124]',
          (mode !== 'google' || busy) && 'hidden',
          disabled && 'pointer-events-none opacity-60',
        )}
      >
        <div ref={slot} data-testid="google-button-slot" style={{ colorScheme: 'light', transform: `scale(${GOOGLE_SCALE})` }} />
      </div>
    </div>
  );
}
