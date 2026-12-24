import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AgreementPopup from '../AgreementPopup';
import { PRIVACY_AGREEMENT_KEY } from '../../models/privacy';

const s = vi.hoisted(() => ({
  auth: {} as Record<string, unknown>, server: {} as Record<string, unknown>,
  getUser: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => s.auth }));
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { getUser: s.getUser, updateUser: s.updateUser } } }));
vi.mock('../../services/auth', () => ({
  signOut: s.signOut,
  needsProfileSetup: (p: { profile_setup_complete?: boolean } | null) => p?.profile_setup_complete !== true,
}));
const signedIn = (metadata = {}, done = true) => {
  s.auth = { session: { user: { id: 'u1', user_metadata: metadata } }, profile: { id: 'u1', profile_setup_complete: done } };
};

beforeEach(() => {
  vi.clearAllMocks();
  s.server = {};
  s.getUser.mockImplementation(async () => ({ data: { user: { id: 'u1', user_metadata: s.server } } }));
  s.updateUser.mockResolvedValue({ error: null });
  signedIn();
});
const settle = () => new Promise((done) => setTimeout(done, 20));

test('asks once, cannot be escaped, and saves when they agreed', async () => {
  render(<AgreementPopup published />);
  const popup = await screen.findByRole('alertdialog', { name: 'Before you go on' });
  expect(popup).toHaveTextContent('your tracks and Summit announcements');
  expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'I agree' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(Date.parse(s.updateUser.mock.calls[0][0].data[PRIVACY_AGREEMENT_KEY])).not.toBeNaN();
  // The app saves the same key (privacyAgreementKey in lib/models/people.dart).
  expect(PRIVACY_AGREEMENT_KEY).toBe('privacy_agreed_2026_12_23');
});

test('the other way out is signing out', async () => {
  render(<AgreementPopup published />);
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  expect(s.signOut).toHaveBeenCalledOnce();
  expect(s.updateUser).not.toHaveBeenCalled();
});

test('is not shown to someone who agreed in the app, offline, mid sign-up, signed out, or while the policy is a draft', async () => {
  const hidden = async (published = true) => {
    const { unmount } = render(<AgreementPopup published={published} />);
    await settle();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    unmount();
  };
  s.server = { [PRIVACY_AGREEMENT_KEY]: '2026-12-24T00:00:00Z' };
  await hidden();
  s.server = {};
  s.getUser.mockRejectedValueOnce(new Error('offline'));
  await hidden();
  signedIn({}, false);
  await hidden();
  s.auth = { session: null, profile: null };
  await hidden();
  signedIn();
  await hidden(false);
});
