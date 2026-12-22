import { expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import HowTheSummitWorks from '../HowTheSummitWorks';
import { howExample } from '../../models/howItWorks';
import { MOCK_SESSIONS, type Session } from '../../models/sessions';

vi.mock('../../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));

const track = (id: string, discipline: string, start: string, end: string): Session => ({
  ...MOCK_SESSIONS[0], id, title: id, track: discipline, start, end,
});

test('visitors see the three steps in order', () => {
  render(<HowTheSummitWorks audience="visitor" />);
  expect(screen.getByRole('heading', { name: 'How the Summit works' })).toBeInTheDocument();
  const steps = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(steps.map((s) => within(s).getByText(/^\d\./).parentElement?.textContent)).toEqual([
    "1. Choose a discipline you're interested in",
    '2. Choose some tracks you like',
    '3. Make your own schedule',
  ]);
  expect(steps.every((s) => !s.hasAttribute('aria-current'))).toBe(true);
});

test('an expert sees what it means for them, with the step they are on marked', () => {
  render(<HowTheSummitWorks audience="expert" current={2} />);
  expect(screen.getByText(/Pick the ones you'd like to serve in/)).toBeInTheDocument();
  const steps = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(steps.map((s) => s.getAttribute('aria-current'))).toEqual([null, 'step', null]);
});

test('visitors and participants read how to participate or spectate; experts and spectators have no such choice', () => {
  for (const audience of ['visitor', 'participant'] as const) {
    const { unmount } = render(<HowTheSummitWorks audience={audience} />);
    expect(screen.getByText('Participate:').parentElement).toHaveTextContent('Participate: Take part in the activity, present your project, and engage.');
    expect(screen.getByText('Spectate:').parentElement).toHaveTextContent('Spectate: Watch and follow along.');
    unmount();
  }
  for (const audience of ['expert', 'spectator'] as const) {
    const { unmount } = render(<HowTheSummitWorks audience={audience} />);
    expect(screen.queryByText('Participate:')).not.toBeInTheDocument();
    unmount();
  }
});

test('the picture never shows participating in a spectate-only track', () => {
  const { tracks } = howExample([
    { ...track('chat', 'techverse', '09:00', '10:00'), spectateOnly: true },
    track('ai', 'techverse', '11:00', '12:00'),
  ], 'techverse');
  expect(Object.fromEntries(tracks.map((t) => [t.session.id, t.join]))).toEqual({ chat: 'spectator', ai: 'participant' });
});

test('the example day never has two tracks at the same time', () => {
  const day = howExample([
    track('a', 'techverse', '09:00', '10:00'),
    track('b', 'techverse', '09:30', '10:30'),
    track('c', 'techverse', '13:00', '14:00'),
    track('d', 'biosphere', '13:30', '14:30'),
    track('e', 'biosphere', '11:00', '12:00'),
  ], 'techverse');
  expect(day.tracks.map((t) => [t.session.id, t.ticked])).toEqual([['a', true], ['b', false], ['c', true]]);
  expect(day.day.map((s) => s.id)).toEqual(['a', 'e', 'c']);
});

test('it still draws before any tracks are in', () => {
  expect(howExample([], 'imaginex')).toMatchObject({ discipline: { name: 'imaginex' }, tracks: [], day: [] });
});
