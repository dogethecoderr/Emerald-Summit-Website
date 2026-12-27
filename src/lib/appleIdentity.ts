/**
 * Continue with Apple on the website (Sign in with Apple JS). Apple's popup
 * hands back an ID token, which Supabase checks with signInWithIdToken: the
 * same thing the app's own Apple sign-in does, so it reaches the same account.
 *
 * It needs a Services ID, which only the Apple Developer account can make
 * (README, "Sign in with Apple"). Until APPLE_SERVICES_ID is filled in, the
 * button does not show. IDs are public, so it lives in code.
 */
export const APPLE_SERVICES_ID = '';

/** The address registered with that Services ID as its Return URL. */
const RETURN_PATH = '/login';

const SCRIPT_URL = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';
const LOAD_TIMEOUT_MS = 8000;

export interface AppleAuthApi {
  init(config: { clientId: string; scope: string; redirectURI: string; nonce: string; usePopup: boolean }): void;
  signIn(): Promise<{
    authorization?: { id_token?: string };
    /** Only the first time this person signs in here. */
    user?: { name?: { firstName?: string; lastName?: string } };
  }>;
}

declare global {
  interface Window {
    AppleID?: { auth?: AppleAuthApi };
  }
}

let loading: Promise<AppleAuthApi | null> | null = null;

/** Loads Apple's script once. Null if it can't load; a later try starts again. */
export function loadAppleIdentity(): Promise<AppleAuthApi | null> {
  if (window.AppleID?.auth) return Promise.resolve(window.AppleID.auth);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const done = (api: AppleAuthApi | null) => {
      window.clearTimeout(timer);
      if (!api) loading = null;
      resolve(api);
    };
    const timer = window.setTimeout(() => done(null), LOAD_TIMEOUT_MS);
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => done(window.AppleID?.auth ?? null);
    script.onerror = () => {
      script.remove();
      done(null);
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * Opens Apple's popup. Null when the person closes it. Call it straight from
 * the click with everything already loaded: Safari blocks a popup that opens
 * after a wait. `hashedNonce` goes in the token; Supabase gets the raw one and
 * compares (see makeNonce).
 */
export async function askApple(api: AppleAuthApi, hashedNonce: string): Promise<{ idToken: string; name: string } | null> {
  api.init({
    clientId: APPLE_SERVICES_ID,
    scope: 'name email',
    redirectURI: window.location.origin + RETURN_PATH,
    nonce: hashedNonce,
    usePopup: true,
  });
  let result: Awaited<ReturnType<AppleAuthApi['signIn']>>;
  try {
    result = await api.signIn();
  } catch (e) {
    const code = (e as { error?: string } | null)?.error;
    if (code === 'popup_closed_by_user' || code === 'user_cancelled_authorize') return null;
    throw new Error("Apple sign-in didn't finish. Try again, or use your email.");
  }
  const idToken = result.authorization?.id_token;
  if (!idToken) throw new Error("Apple sign-in didn't finish. Try again, or use your email.");
  const { firstName = '', lastName = '' } = result.user?.name ?? {};
  return { idToken, name: `${firstName} ${lastName}`.trim() };
}
