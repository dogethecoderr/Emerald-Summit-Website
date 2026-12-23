import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRequireProfile } from '../hooks/useRequireProfile';
import { clearPage, clearReturn, pendingPage, pendingReturn } from '../lib/returnAfterSignUp';

/**
 * Every way of signing up or in ends on /home (the email code, Google,
 * LinkedIn, the sign-up questions, BeAMentor). If a signed-out visitor was
 * sent to sign up from a track's "Add to my day", this takes them from Home
 * back to that track page, with "Add to my day" open, once their account is
 * fully set up. The same goes for a page they opened signed out, such as
 * /pick-tracks from an email. Mounted once, beside the routes.
 */
export default function ReturnAfterSignUp() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // Ready once sign-up, the Code of Conduct and BeAMentor are done. An expert
  // still waiting for approval comes back too: the track page tells them why
  // they cannot add it yet.
  const { ready } = useRequireProfile({ allowPendingExpert: true });

  useEffect(() => {
    if (pathname !== '/home' || !ready) return;
    const back = pendingReturn();
    if (!back) {
      const page = pendingPage();
      clearPage();
      if (page) navigate(page, { replace: true });
      return;
    }
    clearReturn();
    navigate(back.path, { replace: true, state: { add: true } });
  }, [pathname, ready, navigate]);

  return null;
}
