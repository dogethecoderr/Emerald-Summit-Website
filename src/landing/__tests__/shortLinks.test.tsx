import { beforeEach, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
vi.mock('../../pages/LineupPage', () => ({ default: () => <Where page="lineup" /> }));

import App from '../../App';

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const at = (page: string, search: string, state: object) => screen.findByText(JSON.stringify({ page, search, state }));

beforeEach(() => { auth.session = null; });

test('/keynote opens the Lineup page at Keynote', async () => {
  open('/keynote');
  await at('lineup', '', { scrollTo: 'keynote' });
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
