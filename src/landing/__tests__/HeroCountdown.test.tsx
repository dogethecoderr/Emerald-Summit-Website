import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import HeroCountdown from '../HeroCountdown';

afterEach(() => vi.useRealTimers());

test('counts down to 9 AM in Dublin, California, and goes away once the day starts', () => {
  vi.useFakeTimers({ now: new Date('2027-01-22T16:59:59Z') }); // 8:59:59 AM Pacific, the day before
  render(<HeroCountdown />);
  expect(screen.getByRole('timer', { name: '1 day, 0 hours and 0 minutes until the Summit' })).toBeInTheDocument();
  vi.setSystemTime(new Date('2027-01-23T17:00:00Z'));
  act(() => void vi.advanceTimersByTime(1000));
  expect(screen.queryByRole('timer')).toBeNull();
});
