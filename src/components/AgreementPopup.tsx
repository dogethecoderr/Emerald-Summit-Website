// Everyone signed in agrees to the privacy policy and its emails before going
// on: "I agree" or Sign out, with no other way to close it. The answer is saved
// on the account with its time, under the app's key, so it is asked once across
// both. It waits for EAF to approve the policy (PRIVACY_DRAFT).
//
// It asks only after the account itself has been read and has no answer, so
// someone who agreed in the app never sees it here, and a bad connection never
// locks anyone out of their schedule or check-in pass.
import { useEffect, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { AGREEMENT_EMAILS, PRIVACY_AGREEMENT_KEY, PRIVACY_DRAFT, PRIVACY_PATH } from '../models/privacy';
import { needsProfileSetup, signOut } from '../services/auth';

export default function AgreementPopup({ published = !PRIVACY_DRAFT }: { published?: boolean }) {
  const { session, profile } = useAuth();
  const userId = session?.user?.id ?? '';
  const agreed = session?.user?.user_metadata?.[PRIVACY_AGREEMENT_KEY] != null;
  const ready = published && userId !== '' && !agreed && !needsProfileSetup(profile);
  const [askFor, setAskFor] = useState<string | null>(null);
  const answered = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || !supabase || answered.current === userId) return;
    let live = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (live && data.user?.id === userId && data.user.user_metadata?.[PRIVACY_AGREEMENT_KEY] == null) setAskFor(userId);
    }).catch(() => {});
    return () => { live = false; };
  }, [ready, userId]);

  const agree = () => {
    answered.current = userId;
    setAskFor(null);
    // If this doesn't save, they are asked again on the next visit.
    void supabase?.auth.updateUser({ data: { [PRIVACY_AGREEMENT_KEY]: new Date().toISOString() } }).catch(() => {});
  };

  return (
    <Dialog open={ready && askFor === userId}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          role="alertdialog"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed left-1/2 top-1/2 z-50 max-h-[90svh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-lg"
        >
          <DialogTitle className="font-display text-xl font-bold leading-tight">Before you go on</DialogTitle>
          <DialogDescription className="mt-3 text-[15px] leading-relaxed">
            To use Emerald Summit, you need to agree to our{' '}
            <a href={PRIVACY_PATH} target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground underline underline-offset-4">Privacy Policy</a>{' '}
            and {AGREEMENT_EMAILS}.
          </DialogDescription>
          <div className="mt-6 flex flex-col gap-2">
            <Button className="h-11 w-full" onClick={agree}>I agree</Button>
            <Button variant="ghost" className="h-11 w-full" onClick={() => void signOut()}>Sign out</Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
