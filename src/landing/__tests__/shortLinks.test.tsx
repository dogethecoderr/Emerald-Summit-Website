import { beforeEach, expect, test, vi } from 'vitest';
import { configure, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const auth = vi.hoisted(() => ({ session: null as object | null, loadingProfile: false }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../hooks/useRequireProfile', () => ({ useRequireProfile: () => ({ ready: true, redirect: null }) }));
vi.mock('../../components/AppShell', () => ({ default: () => <p>portal</p> }));
vi.mock('../../components/LandingNav', () => ({ default: () => null }));
vi.mock('../../components/LandingFooter', () => ({ default: () => null }));
vi.mock('../../components/verse/DisciplinesExplorer', () => ({ default: () => <p>explorer</p> }));
vi.mock('../../components/ScrollToTop', () => ({ default: () => null }));
vi.mock('../../components/GetTheAppBanner', () => ({ default: () => null }));
vi.mock('../../components/Summit27Intro', () => ({ default: () => null }));

function Where({ page }: { page: string }) {
  const { search, state } = useLocation();
  return <p>{JSON.stringify({ page, search, state })}</p>;
}
vi.mock('../../pages/WelcomePage', () => ({ default: () => <Where page="landing" /> }));
vi.mock('../../pages/KeynotePage', () => ({ default: () => <Where page="keynote" /> }));
vi.mock('../../pages/LineupPage', () => ({ default: ({ page }: { page: string }) => <Where page={page} /> }));

import App from '../../App';
import { KEYNOTE_OLD_PATH } from '../../models/keynote';
import { jumpToSection } from '../shortLinks';

// The first page's code loads during its test, which can pass the default second when the whole suite runs.
configure({ asyncUtilTimeout: 4000 });

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const at = (page: string, search: string, state: object) => screen.findByText(JSON.stringify({ page, search, state }));

beforeEach(() => { auth.session = null; });

test.each(['/keynote', '/lineup/keynote', '/keynote-and-team', KEYNOTE_OLD_PATH])('%s opens the Keynote page', async (path) => {
  open(path);
  await screen.findByText(JSON.stringify({ page: 'keynote', search: '', state: null }));
});

test('/disciplines opens the landing page at Disciplines', async () => {
  open('/disciplines');
  await at('landing', '', { scrollTo: 'disciplines', jump: true });
});

test('/calendar opens it with the calendar showing', async () => {
  open('/calendar');
  await at('landing', '?view=calendar', { scrollTo: 'calendar', jump: true });
});

test('a link to one discipline, and the portal tab, stay on /disciplines', async () => {
  const { unmount } = open('/disciplines?verse=techverse');
  await screen.findByText('explorer');
  unmount();
  auth.session = {};
  open('/disciplines');
  await screen.findByText('portal');
});

test('a link opened in a background tab is at its section, and still follows the page once someone looks', () => {
  vi.useFakeTimers();
  // No frame is drawn until the tab is looked at.
  let draw: FrameRequestCallback = () => {};
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { draw = cb; return 1; });
  const section = document.createElement('section');
  section.id = 'disciplines';
  const scroll = vi.fn();
  section.scrollIntoView = scroll;
  document.body.append(section);
  const removed = vi.spyOn(window, 'removeEventListener');
  const stopped = () => removed.mock.calls.some(([type]) => type === 'wheel');

  const stop = jumpToSection('disciplines');
  expect(scroll).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(60_000);
  expect(stopped()).toBe(false);
  draw(0);
  expect(scroll).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(4000);
  expect(stopped()).toBe(true);

  stop();
  section.remove();
  raf.mockRestore();
  removed.mockRestore();
  vi.useRealTimers();
});
