// Profile > Delete account. Two steps so it can't happen by accident: a
// "Yes, delete my account" warning, then typing your own email to unlock the
// final button (a confirmation check rather than a bot CAPTCHA: only a
// signed-in person can reach this).
import { useState } from 'react';
import { Loader2 } from '@/components/icons';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isAppleRelayEmail } from '../models/roles';
import { FUTURE_PROGRAMS_LABEL } from '../models/privacy';

export default function DeleteAccountDialog({ open, onOpenChange, email, askFuturePrograms = false, onDelete }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
  /** Asks whether EAF may keep their contact details for future programs. */
  askFuturePrograms?: boolean;
  /** Deletes the account; throws with a message to show if it can't. */
  onDelete: (futurePrograms: boolean) => Promise<void>;
}) {
  const [step, setStep] = useState<'warn' | 'confirm'>('warn');
  const [typed, setTyped] = useState('');
  const [futurePrograms, setFuturePrograms] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Their email, or DELETE when Apple made up a long one to hide it (as in the app).
  const hidden = isAppleRelayEmail(email);
  const toType = hidden ? 'DELETE' : email.trim();
  const matches = typed.trim().toLowerCase() === toType.toLowerCase() && toType !== '';

  const close = (next: boolean) => {
    if (deleting) return;
    if (!next) {
      setStep('warn');
      setTyped('');
      setFuturePrograms(false);
      setError(null);
    }
    onOpenChange(next);
  };

  const confirm = async () => {
    if (!matches || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(futurePrograms);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Delete your account?</DialogTitle>
          <DialogDescription>
            This deletes your Summit account for good, on the website and the app. It can't be undone.
          </DialogDescription>
        </DialogHeader>

        {step === 'warn' ? (
          <div className="space-y-4">
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Your profile and QR pass are deleted.</li>
              <li>You are taken off every track on your day and any team you are on.</li>
              <li>To come back, you'd sign up again from the start.</li>
            </ul>
            {askFuturePrograms && (
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <Checkbox
                  checked={futurePrograms}
                  onCheckedChange={(v) => setFuturePrograms(v === true)}
                  className="mt-0.5"
                  aria-label={FUTURE_PROGRAMS_LABEL}
                />
                <span>{FUTURE_PROGRAMS_LABEL}</span>
              </label>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button>
              <Button type="button" variant="destructive" onClick={() => setStep('confirm')}>Yes, delete my account</Button>
            </div>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void confirm();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="delete-confirm-email" className="text-sm">
                To confirm, type {hidden ? '' : 'your email: '}<span className="font-semibold">{toType}</span>
              </Label>
              <Input
                id="delete-confirm-email"
                type={hidden ? 'text' : 'email'}
                autoComplete="off"
                autoFocus
                value={typed}
                disabled={deleting}
                onChange={(e) => setTyped(e.target.value)}
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" disabled={deleting} onClick={() => close(false)}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={!matches || deleting}>
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete account forever'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
