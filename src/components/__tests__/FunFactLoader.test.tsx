import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import FunFactLoader, { FACT_MS, SLOW_MS } from '../FunFactLoader';
import RootErrorBoundary from '../RootErrorBoundary';
import { LOADING_FACTS, firstFactIndex } from '../../models/loadingFacts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('shows a Summit fact instead of a blank screen, and moves on to the next one', () => {
  render(<FunFactLoader />);
  expect(screen.getByRole('status')).toHaveTextContent('Did you know?');
  expect(screen.getByText(LOADING_FACTS[0])).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(FACT_MS); });
  expect(screen.getByText(LOADING_FACTS[1])).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reload page' })).not.toBeInTheDocument();
});

test('offers Reload when loading takes too long', () => {
  render(<FunFactLoader />);
  act(() => { vi.advanceTimersByTime(SLOW_MS); });
  expect(screen.getByText(/taking longer than usual/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
});

test('the facts follow the Summit wording rules', () => {
  for (const fact of LOADING_FACTS) {
    expect(fact).not.toMatch(/\bverses?\b|universe|aren['’]t|\bsummit\b/);
  }
  expect(firstFactIndex(() => 0.9999)).toBeLessThan(LOADING_FACTS.length);
});

test('a crash outside any page shows Reload instead of a blank screen', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => { throw new Error('provider failed'); };
  render(<RootErrorBoundary><Broken /></RootErrorBoundary>);
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/home');
});
