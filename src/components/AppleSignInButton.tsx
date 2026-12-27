// "Continue with Apple". Shows only once APPLE_SERVICES_ID is set
// (lib/appleIdentity.ts). Apple's popup opens over the page; nothing leaves it.
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from '@/components/icons';
import { APPLE_SERVICES_ID, askApple, loadAppleIdentity, type AppleAuthApi } from '../lib/appleIdentity';
import { makeNonce } from '../lib/googleIdentity';
import { isSupabaseConfigured } from '../lib/supabase';
import { signInWithAppleIdToken } from '../services/auth';
import { AUTH_BUTTON_APPLE } from './authButton';

export default function AppleSignInButton({
  disabled,
  onStart,
  onSignedIn,
}: {
  disabled?: boolean;
  onStart?: () => void;
  onSignedIn: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  // Loaded before the click, so the popup opens at once.
  const ready = useRef<{ api: AppleAuthApi; nonce: { raw: string; hashed: string } } | null>(null);

  const prepare = async () => {
    const [api, nonce] = await Promise.all([loadAppleIdentity(), makeNonce()]);
    ready.current = api ? { api, nonce } : null;
  };

  useEffect(() => {
    if (APPLE_SERVICES_ID) void prepare();
  }, []);

  if (!APPLE_SERVICES_ID) return null;

  const start = async () => {
    onStart?.();
    setBusy(true);
    try {
      if (!ready.current) await prepare();
      const now = ready.current;
      if (!now) throw new Error("Couldn't reach Apple. Try again, or use your email.");
      const answer = await askApple(now.api, now.nonce.hashed);
      if (answer) {
        await signInWithAppleIdToken(answer.idToken, now.nonce.raw, answer.name);
        await onSignedIn();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
      void prepare(); // a fresh nonce for the next try
    }
  };

  return (
    <button type="button" onClick={() => void start()} disabled={!isSupabaseConfigured || disabled || busy} className={AUTH_BUTTON_APPLE}>
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <AppleLogo />}
      Continue with Apple
    </button>
  );
}

function AppleLogo() {
  return (
    <svg viewBox="0 0 24 24" width={20} height={20} fill="currentColor" aria-hidden className="-mt-0.5">
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  );
}
