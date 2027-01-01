import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '../lib/supabase';
import {
  getCurrentProfile,
  signOut,
  SignInRefusedError,
  takeTestAccountNotice,
  takeOAuthError,
  type Profile,
} from '../services/auth';
import { toast } from 'sonner';
import type { Session } from '@supabase/supabase-js';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  loadingProfile: boolean;
  /** False when the account couldn't be read, so what is on screen may be out of date. */
  refreshProfile: () => Promise<boolean>;
  /** Why the last sign-in ended or didn't finish. Shown on the sign-in page until the next try. */
  signInError: string | null;
  clearSignInError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// A Google sign-in that failed comes back with the reason in the URL. Read it
// once at load: StrictMode runs state initializers twice, and the first run
// already removes it from the address bar.
const oauthErrorAtLoad = takeOAuthError();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [signInError, setSignInError] = useState<string | null>(oauthErrorAtLoad);
  // Every load gets a number; only the newest may set the profile, so a slow
  // load can't bring back the previous account after a sign-out or switch
  // (the app's _epoch guard).
  const epoch = useRef(0);
  const profileRef = useRef<Profile | null>(null);
  profileRef.current = profile;

  const refreshProfile = async (currentSession?: Session | null): Promise<boolean> => {
    const s = currentSession !== undefined ? currentSession : session;
    const mine = ++epoch.current;
    if (!s?.user) {
      setProfile(null);
      setLoadingProfile(false);
      return true;
    }

    // Re-reading the same account keeps the page up instead of a skeleton.
    if (profileRef.current?.id !== s.user.id) setLoadingProfile(true);
    try {
      const next = await getCurrentProfile(s.user);
      if (mine !== epoch.current) return true;
      setProfile(next);
      const notice = takeTestAccountNotice();
      if (notice) toast.info(notice);
      return true;
    } catch (err) {
      if (mine !== epoch.current) return true;
      // A brief failure re-reading an account that's already loaded keeps it.
      if (!(err instanceof SignInRefusedError) && profileRef.current?.id === s.user.id) {
        console.warn(err);
        return false;
      }
      // An account that can't be read ends the session outright.
      console.error(err);
      setSession(null);
      setProfile(null);
      setSignInError(
        err instanceof SignInRefusedError
          ? err.message
          : "We couldn't load your account. Try signing in again.",
      );
      await signOut().catch(() => {});
      return false;
    } finally {
      if (mine === epoch.current) setLoadingProfile(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    
    // With no configured client there is no session to restore, and the
    // loading state must still resolve.
    if (!supabase) {
      setSession(null);
      setProfile(null);
      setLoadingProfile(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setSession(session);
      refreshProfile(session);
    }).catch((err: unknown) => {
      // A stored session that can't be read (blocked storage, a corrupt token)
      // used to leave the site loading forever. Carry on signed out instead.
      console.error(err);
      if (!mounted) return;
      setSession(null);
      setProfile(null);
      setLoadingProfile(false);
    });

    const subscription = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return;
      setSession(newSession);
      // A refreshed token is the same account: nothing to re-read.
      if (event === 'TOKEN_REFRESHED') return;
      refreshProfile(newSession);
    }).data.subscription;

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loadingProfile,
        refreshProfile,
        signInError,
        clearSignInError: () => setSignInError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (ctx === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
