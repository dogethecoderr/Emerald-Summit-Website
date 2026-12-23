import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import UnsubscribePage from '../UnsubscribePage';

const state = vi.hoisted(() => ({ invoke: vi.fn(), refresh: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ supabase: { functions: { invoke: state.invoke } } }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ session: null, refreshProfile: state.refresh }) }));

const open = (query: string) => render(<MemoryRouter initialEntries={[`/unsubscribe${query}`]}><UnsubscribePage /></MemoryRouter>);
beforeEach(() => vi.clearAllMocks());

test('asks first, then unsubscribes the account in the link', async () => {
  const user = userEvent.setup();
  state.invoke.mockResolvedValue({ data: { ok: true }, error: null });
  open('?u=user-1&t=abc');
  expect(state.invoke).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Unsubscribe' }));
  expect(state.invoke).toHaveBeenCalledWith('email-unsubscribe', { body: { u: 'user-1', t: 'abc' } });
  expect(await screen.findByRole('heading', { name: "You're unsubscribed" })).toBeInTheDocument();
});

test('a failed save can be tried again; a bad link says so', async () => {
  const user = userEvent.setup();
  state.invoke.mockResolvedValueOnce({ data: null, error: { context: { status: 500 } } });
  open('?u=user-1&t=abc');
  await user.click(screen.getByRole('button', { name: 'Unsubscribe' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Try again');
  state.invoke.mockResolvedValueOnce({ data: null, error: { context: { status: 400 } } });
  await user.click(screen.getByRole('button', { name: 'Unsubscribe' }));
  expect(await screen.findByRole('heading', { name: "This link doesn't work" })).toBeInTheDocument();
});

test('a link with nothing in it goes straight to the other ways', () => {
  open('');
  expect(screen.getByRole('heading', { name: "This link doesn't work" })).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
