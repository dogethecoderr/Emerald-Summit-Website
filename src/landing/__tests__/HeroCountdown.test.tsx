import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { replaceDayBlocks, SUMMIT_DAY_BLOCKS } from '../../models/dayBlocks';
import HeroCountdown from '../HeroCountdown';

afterEach(() => vi.useRealTimers());

test('counts down to check-in at 8:30 in Dublin, California, and goes away once the day starts', () => {
  vi.useFakeTimers({ now: new Date('2027-01-22T16:29:59Z') }); // 8:29:59 AM Pacific, the day before
  render(<HeroCountdown />);
  expect(screen.getByRole('timer', { name: '1 day, 0 hours and 0 minutes until the Summit' })).toBeInTheDocument();
  vi.setSystemTime(new Date('2027-01-23T16:30:00Z'));
  act(() => void vi.advanceTimersByTime(1000));
  expect(screen.queryByRole('timer')).toBeNull();
});

test('shows no countdown until the start time has loaded', () => {
  const sample = [...SUMMIT_DAY_BLOCKS];
  replaceDayBlocks([]);
  render(<HeroCountdown />);
  expect(screen.queryByRole('timer')).toBeNull(); // there, but unseen
  replaceDayBlocks(sample);
});
