import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, test, vi } from 'vitest';

vi.mock('../../../lib/supabase', () => ({ supabase: null, isSupabaseConfigured: false }));
const auth = vi.hoisted(() => ({ session: null as null | { user: { id: string } } }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ profile: null, session: auth.session }) }));
vi.mock('../../../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
vi.mock('../FlowingBorder', () => ({ default: () => null }));
vi.mock('../../../context/ScheduleContext', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../../context/ScheduleContext')>(),
  useSchedule: () => ({
    listFor: () => [], mySchedule: [], expertSchedule: [], volunteerSchedule: [], spectating: [], loading: false, scheduleError: null,
  }),
}));
const experts = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock('../../../services/experts', () => ({ fetchPublicExperts: async () => experts.list }));
vi.mock('../../session/SessionView', () => ({
  default: ({ id }: { id: string }) => <h1>Session {id}</h1>,
}));

import { VersePortalProvider, useOpenVerse } from '../ExploreVerses';
import DisciplinesExplorer from '../DisciplinesExplorer';

function Opener() {
  const open = useOpenVerse();
  return <button type="button" onClick={() => open('techverse', { x: 0, y: 0 })}>open</button>;
}

function openVerse() {
  render(
    <MemoryRouter>
      <VersePortalProvider mine={new Set()} canSchedule={false}>
        <Opener />
      </VersePortalProvider>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('open'));
}

test('a discipline opens on its Tracks tab, with no chip row', () => {
  openVerse();
  const dialog = screen.getByRole('dialog');
  expect(screen.getAllByRole('tab').map((t) => t.textContent?.replace(/\d+$/, ''))).toEqual(['Tracks', 'Experts', 'Team']);
  expect(screen.getByRole('tab', { name: /^Tracks/ })).toHaveAttribute('aria-selected', 'true');
  expect(screen.queryByRole('heading', { name: 'Sessions' })).toBeNull();
  // The old chip row put every track name on a button.
  expect(dialog.querySelectorAll('button[aria-current]')).toHaveLength(0);
});

test('the open discipline is kept in the URL and reopens from it', () => {
  render(
    <MemoryRouter initialEntries={['/disciplines?verse=techverse']}>
      <VersePortalProvider mine={new Set()} canSchedule={false}>
        <p>grid</p>
      </VersePortalProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole('dialog', { name: 'TechVerse' })).toBeInTheDocument();
});

test('a session opens inside the discipline page, and Back returns to the list', () => {
  render(
    <MemoryRouter initialEntries={['/disciplines?verse=techverse']}>
      <VersePortalProvider mine={new Set()} canSchedule={false}>
        <p>grid</p>
      </VersePortalProvider>
    </MemoryRouter>,
  );
  const dialog = screen.getByRole('dialog', { name: 'TechVerse' });
  const first = dialog.querySelector('h3 a') as HTMLAnchorElement;
  const id = first.getAttribute('href')!.split('/').pop()!;
  fireEvent.click(first);
  // Same dialog (same world), now showing the session.
  expect(screen.getByRole('heading', { name: `Session ${id}` })).toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: /^Tracks/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('tab', { name: /^Tracks/ })).toBeInTheDocument();
});

test('a Discover chip can open the discipline straight on a session', () => {
  render(
    <MemoryRouter initialEntries={['/disciplines?verse=techverse&session=s2']}>
      <VersePortalProvider mine={new Set()} canSchedule={false}>
        <p>grid</p>
      </VersePortalProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Session s2' })).toBeInTheDocument();
});

test('the Summit logo takes you home from a discipline and from a track inside it', () => {
  auth.session = { user: { id: 'me' } };
  render(
    <MemoryRouter initialEntries={['/disciplines?verse=techverse']}>
      <Routes>
        <Route path="/home" element={<p>dashboard</p>} />
        <Route
          path="/disciplines"
          element={
            <VersePortalProvider mine={new Set()} canSchedule={false}>
              <p>grid</p>
            </VersePortalProvider>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  const home = () => screen.getByRole('link', { name: 'Emerald Summit ’27, back to home' });
  expect(home()).toHaveAttribute('href', '/home');
  expect(home()).toHaveTextContent('Emerald Summit ’27');
  // Still there once a track is open.
  const dialog = screen.getByRole('dialog', { name: 'TechVerse' });
  fireEvent.click(dialog.querySelector('h3 a') as HTMLAnchorElement);
  fireEvent.click(home());
  expect(screen.getByText('dashboard')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
  auth.session = null;
});

test('signed out (browsing from the landing page), the Summit logo goes to the landing page', () => {
  render(
    <MemoryRouter initialEntries={['/?verse=techverse']}>
      <Routes>
        <Route
          path="/"
          element={
            <VersePortalProvider mine={new Set()} canSchedule={false}>
              <p>landing</p>
            </VersePortalProvider>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Emerald Summit ’27, back to home' })).toHaveAttribute('href', '/');
});

test("the Experts tab lists only this discipline's experts, and Team its leads, discipline leads first", async () => {
  const expert = (id: string, name: string, discipline: string) => ({
    id, name, photoUrl: null, title: 'Engineer', company: 'Acme', expertise: 'Robotics', bio: null,
    linkedInUrl: null, tracks: [{ id: 't-' + id, title: 'A track', discipline }],
  });
  experts.list = [expert('e1', 'Dr. Rivera', 'techverse'), expert('e2', 'Pat Lee', 'biosphere')];
  openVerse();
  // The tabs carry no counts.
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Tracks', 'Experts', 'Team']);
  fireEvent.click(screen.getByRole('tab', { name: 'Experts' }));
  const panel = screen.getByRole('tabpanel');
  expect(await within(panel).findByText('Dr. Rivera')).toBeInTheDocument();
  expect(within(panel).queryByText('Pat Lee')).toBeNull();
  expect(within(panel).queryByText(/sharing their time/)).toBeNull();

  fireEvent.click(screen.getByRole('tab', { name: 'Team' }));
  const names = within(screen.getByRole('tabpanel')).getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
  // TechVerse Engineering's leads come before its track leads.
  expect(names.slice(0, 2).sort()).toEqual(['Guhan Bala', 'Markus Leung']);
  expect(names).toContain('Kashvi Gupta');
  expect(names).not.toContain('Salma Othman');
  experts.list = [];
});

test('a note points to the Summit Schedule until the first switch, then stays away', () => {
  localStorage.removeItem('summit_schedule_seen');
  const explorer = <MemoryRouter><DisciplinesExplorer header={() => null} /></MemoryRouter>;
  const { unmount } = render(explorer);
  expect(screen.getByText('switch to see the schedule!')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Summit Schedule' }));
  expect(screen.queryByText('switch to see the schedule!')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Disciplines' }));
  expect(screen.queryByText('switch to see the schedule!')).toBeNull();
  unmount();
  render(explorer);
  expect(screen.queryByText('switch to see the schedule!')).toBeNull();
});
