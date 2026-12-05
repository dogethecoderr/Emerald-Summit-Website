import { useAuth } from '../context/AuthContext';
import { needsProfileSetup } from '../services/auth';
import { missingGateField } from '../models/profileFields';
import { needsCodeOfConduct } from '../models/codeOfConduct';
import { needsBeamentor } from '../models/beamentor';

/**
 * Shared guard for the authenticated tabs. Returns a `redirect` path when the
 * page shouldn't render its own content yet/at all, so each page can do:
 *
 *   const { ready, redirect } = useRequireProfile();
 *   if (redirect) return <Navigate to={redirect} replace />;
 *   if (!ready) return <Skeleton />;
 */
export function useRequireProfile(options: { allowPendingExpert?: boolean } = {}): {
  ready: boolean;
  redirect: string | null;
  roleName: string;
} {
  const { session, profile, loadingProfile } = useAuth();
  const roleName = (profile?.role as string | undefined) ?? 'participant';

  // Loading first: on a cold load the session is still null while it is being
  // restored, and redirecting then lost every deep link (a bookmarked /schedule).
  if (loadingProfile) {
    return { ready: false, redirect: null, roleName };
  }
  if (session == null) {
    return { ready: false, redirect: '/home', roleName };
  }
  // The app's auth gate: finish sign-up, then a volunteer or admin with no
  // number, or a student volunteer or ambassador with no grade, adds it, and
  // everyone agrees to the Code of Conduct.
  if (needsProfileSetup(profile) || missingGateField(profile as Parameters<typeof missingGateField>[0])
    || needsCodeOfConduct(profile)) {
    return { ready: false, redirect: '/profile', roleName };
  }
  // Then an expert applies for BeAMentor and ticks that it was submitted.
  if (needsBeamentor(profile)) {
    return { ready: false, redirect: '/expert/beamentor', roleName };
  }
  if (!options.allowPendingExpert && roleName === 'expert' && profile?.expert_status !== 'approved') {
    return { ready: false, redirect: '/home', roleName };
  }
  return { ready: true, redirect: null, roleName };
}

/** Role-gated variant: also bounces to /home when the role isn't allowed. */
export function useRequireRole(allowed: string[]): {
  ready: boolean;
  redirect: string | null;
  roleName: string;
} {
  const base = useRequireProfile();
  if (base.ready && !allowed.includes(base.roleName)) {
    return { ...base, ready: false, redirect: '/home' };
  }
  return base;
}
