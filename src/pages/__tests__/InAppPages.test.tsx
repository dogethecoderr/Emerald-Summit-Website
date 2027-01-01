import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import AppTopBanner from '../../components/AppTopBanner';
import { bannerPlatform } from '../../components/GetTheAppBanner';
import { opened, readInApp } from '../../lib/inApp';
import KeynotePage from '../KeynotePage';
import PastSummitsPage from '../PastSummitsPage';

vi.mock('../../components/LandingNav', () => ({ default: () => <nav aria-label="Site menu" /> }));
vi.mock('../../components/LandingFooter', () => ({ default: () => <footer>Site footer</footer> }));

const IN_APP = '?in-app=1&top=59&bottom=34&theme=dark';
const post = vi.fn();
beforeEach(() => {
  window.SummitApp = { postMessage: post };
});
afterEach(() => {
  window.history.replaceState(null, '', '/');
  delete window.SummitApp;
  delete window.summitOpen;
  post.mockClear();
});

const pages = [['keynote', KeynotePage], ['EAF over the years', PastSummitsPage]] as const;

test('the app’s address says how much room to leave and which sky to show', () => {
  expect(readInApp(IN_APP)).toEqual({ top: 59, bottom: 34, theme: 'dark' });
  expect(readInApp('?in-app=1&top=9999&bottom=x&theme=pink')).toEqual({ top: 120, bottom: 0, theme: 'system' });
  expect(readInApp('?top=59')).toBeNull();
});

test.each(pages)('inside the app the %s page has no site menu or footer, and its button opens Explore', (_, Page) => {
  window.history.replaceState(null, '', IN_APP);
  render(<MemoryRouter><Page /></MemoryRouter>);
  expect(screen.queryByRole('navigation', { name: 'Site menu' })).toBeNull();
  expect(screen.queryByText('Site footer')).toBeNull();
  expect(screen.queryByText('Save your spot')).toBeNull();
  fireEvent.click(screen.getAllByRole('button', { name: 'Explore' })[0]);
  expect(post).toHaveBeenCalledWith('explore');
});

test.each(pages)('in a browser the %s page keeps its menu, footer and sign-up button', (_, Page) => {
  render(<MemoryRouter><Page /></MemoryRouter>);
  expect(screen.getByRole('navigation', { name: 'Site menu' })).toBeInTheDocument();
  expect(screen.getByText('Site footer')).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /Save your spot/ })[0]).toHaveAttribute('href', '/home');
});

test('the page waits for the app to clear its opening picture', async () => {
  let open = false;
  const waiting = opened().then(() => (open = true));
  expect(post).toHaveBeenCalledWith('ready');
  await Promise.resolve();
  expect(open).toBe(false);
  window.summitOpen?.();
  await waiting;
  expect(open).toBe(true);
});

test('inside the app nothing offers the app', () => {
  window.history.replaceState(null, '', IN_APP);
  render(<MemoryRouter><AppTopBanner /></MemoryRouter>);
  expect(screen.queryByText(/The Summit app is here/)).toBeNull();
  expect(bannerPlatform('ios', IN_APP)).toBeNull();
  expect(bannerPlatform('ios', '')).not.toBeNull();
});
