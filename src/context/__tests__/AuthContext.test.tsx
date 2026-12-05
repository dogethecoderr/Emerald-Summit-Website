import { describe, test, expect, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const signOut = vi.hoisted(() => vi.fn(async () => ({ error: null })));
const auth = vi.hoisted(() => ({
  listener: null as null | ((event: string, session: unknown) => void),
  load: null as null | ((user: { id: string }) => Promise<unknown>),
}));

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'user-1', email: 'student@example.com' } } },
      }),
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
        auth.listener = cb;
        return { data: { subscription: { unsubscribe() {} } } };
      },
      signOut,
    },
  },
}));

vi.mock('../../services/auth', async (importActual) => {
  const actual = await importActual<typeof import('../../services/auth')>();
  return {
    ...actual,
    getCurrentProfile: vi.fn(async (user: { id: string }) => {
      if (auth.load) return auth.load(user);
      throw new actual.SignInRefusedError(
        "Your email is not on the list of people allowed to be a volunteer. Please email support@ehsacademics.org.",
        'volunteer',
      );
    }),
  };
});

const { AuthProvider, useAuth } = await import('../AuthContext');
const { default: RolesPage } = await import('../../pages/RolesPage');

function Probe() {
  const { session, profile } = useAuth();
  return <div data-testid="state">{session ? `signed in: ${profile?.role}` : 'signed out'}</div>;
}

describe('AuthProvider', () => {
  test('a refused sign-in signs out and shows the reason instead of another role', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Probe />
          <RolesPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("Your email is not on the list of people allowed to be a volunteer. Please email support@ehsacademics.org."),
    ).toBeInTheDocument();
    expect(screen.getByTestId('state')).toHaveTextContent('signed out');
    await waitFor(() => expect(signOut).toHaveBeenCalled());
  });

  test('a failed re-read of an account already loaded keeps it signed in (weak Wi-Fi on a tab refocus)', async () => {
    signOut.mockClear();
    let fail = false;
    auth.load = async (user) => {
      if (fail) throw new Error("We couldn't load your account. Try signing in again. (Failed to fetch)");
      return { id: user.id, role: 'participant', name: 'Sam' };
    };
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <MemoryRouter>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText('signed in: participant')).toBeInTheDocument();
    fail = true;
    await act(async () => { auth.listener?.('SIGNED_IN', { user: { id: 'user-1', email: 'student@example.com' } }); });
    await act(async () => {});
    expect(screen.getByTestId('state')).toHaveTextContent('signed in: participant');
    expect(signOut).not.toHaveBeenCalled();
    auth.load = null;
  });
});
