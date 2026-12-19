import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { rememberReturn } from '../../lib/returnAfterSignUp';

/**
 * Asked when a signed-out visitor taps "Add to my day": tracks go on an
 * account's day, so they sign up first. The track page they are on is
 * remembered, and once sign-up is done they come back to it with "Add to my
 * day" open (see ReturnAfterSignUp).
 */
export default function SignUpToAddDialog({
  open,
  sessionId,
  trackTitle,
  onClose,
}: {
  open: boolean;
  sessionId: string;
  trackTitle: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const go = () => {
    rememberReturn(pathname + search, sessionId, trackTitle);
    onClose();
    navigate('/roles');
  };
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sign up to add this track</DialogTitle>
          <DialogDescription>
            Your day at the Summit is saved to your account. Sign up (or sign in) and we will bring you right back to{' '}
            <span className="font-semibold text-foreground">{trackTitle}</span> so you can add it.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>Not now</Button>
          <Button className="bg-emerald text-white hover:bg-emerald-deep" onClick={go}>Sign up</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
