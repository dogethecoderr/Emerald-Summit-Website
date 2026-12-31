import type { ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Summit27Page from '../Summit27Page';
import LineupPage from '../LineupPage';
import SponsorTiers from '../../components/SponsorTiers';
import LandingNav from '../../components/LandingNav';
import { navItemsForRole } from '../../components/AppShell';
import { EAF_VOLUNTEER_URL } from '../../components/home/AboutSections';
import { SPONSOR_TIERS } from '../../models/sponsors';
import { EXPERTS_EMPTY } from '../../components/ExpertsDirectory';
import { TEAM_MEMBERS } from '../../models/team';

const state = vi.hoisted(() => ({
  guard: { ready: true, redirect: null as string | null },
}));
vi.mock('../../components/AppShell', async (importActual) => ({
  ...(await importActual<typeof import('../../components/AppShell')>()),
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../../services/experts', () => ({ fetchPublicExperts: () => Promise.resolve([]) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ session: null, profile: null }) }));
vi.mock('../../hooks/useRequireProfile', () => ({ useRequireProfile: () => state.guard }));

beforeEach(() => {
  state.guard = { ready: true, redirect: null };
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/summit-27/:tab" element={<Summit27Page />} />
        <Route path="/roles" element={<p>Roles page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Summit '27 page", () => {
  test('is signed-in only: a visitor is sent to sign in', () => {
    state.guard = { ready: false, redirect: '/roles' };
    renderAt('/summit-27/sponsors');
    expect(screen.getByText('Roles page')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Sponsor tiers, highest first' })).not.toBeInTheDocument();
  });

  test("the landing navbar's Summit '27 menu opens on hover or keyboard focus and closes on Escape", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><LandingNav /></MemoryRouter>);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const summit = within(nav).getByRole('button', { name: "Summit '27" });
    expect(summit).toHaveAttribute('aria-expanded', 'false');
    await user.hover(summit);
    expect(summit).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual(
      ['About', 'Get involved', 'Disciplines', "Summit '27", 'Keynote', 'Sponsors', 'Experts', 'Team', 'EAF over the years', 'FAQ', 'Contact'],
    );
    await user.unhover(summit);
    expect(summit).toHaveAttribute('aria-expanded', 'false');
    // Keyboard: focusing the label opens the menu; Escape closes it and keeps focus on the label.
    act(() => summit.focus());
    expect(summit).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(summit).toHaveAttribute('aria-expanded', 'false');
    expect(summit).toHaveFocus();
  });

  test("the landing navbar's Summit '27 menu opens separate pages", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<LandingNav />} />
          <Route path="/lineup" element={<LineupPage page="sponsors" />} />
          <Route path="/lineup/team" element={<LineupPage page="team" />} />
          <Route path="/past-summits" element={<><LandingNav /><p>The years page</p></>} />
        </Routes>
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual(
      ['About', 'Get involved', 'Disciplines', "Summit '27", 'FAQ', 'Contact'],
    );
    await user.hover(within(nav).getByRole('button', { name: "Summit '27" }));
    // fireEvent: user-event's pointer move between buttons reads as leaving the menu in jsdom (no relatedTarget), closing it.
    fireEvent.click(within(nav).getByRole('button', { name: 'Team' }));
    const headings = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings()).toEqual(['Team']);
    expect(['Event Organizers', 'Developers', 'Ambassadors', 'EAF Team'].flatMap((name) => within(screen.getByRole('list', { name })).getAllByRole('listitem'))).toHaveLength(TEAM_MEMBERS.length);
    expect(screen.getByRole('heading', { name: 'Deep Shah' })).toBeInTheDocument();

    const pick = (name: string) => {
      const main = screen.getByRole('navigation', { name: 'Main' });
      fireEvent.focus(within(main).getByRole('button', { name: "Summit '27" }));
      fireEvent.click(within(main).getByRole('button', { name }));
    };
    // Sponsors and Experts share a page.
    pick('Experts');
    expect(headings()).toEqual(['Sponsors', 'Experts']);
    expect(await screen.findByText(EXPERTS_EMPTY)).toBeInTheDocument();
    pick('EAF over the years');
    expect(screen.getByText('The years page')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Summit '27" })).toHaveAttribute('aria-current', 'location');
  });

  test('the sidebar has one Summit \'27 tab, opening Keynote, for every role', () => {
    for (const role of ['participant', 'attendee', 'expert', 'volunteer', 'admin']) {
      const items = navItemsForRole(role).filter((n) => n.to.startsWith('/summit-27'));
      expect(items.map((n) => [n.label, n.to, n.opens])).toEqual([["Summit '27", '/summit-27', '/summit-27/keynote']]);
    }
  });

  test('subtabs (keynote, sponsors, experts, team) switch, with Donate on each', async () => {
    renderAt('/summit-27/keynote');
    expect(screen.getByRole('link', { name: /Meet Festus/ })).toHaveAttribute('href', '/keynote');
    expect(screen.getByText('Saturday, January 23, 2027 · 8:30 AM to 4:30 PM · Emerald High School, Dublin, CA')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Donate/ })).toBeInTheDocument();

    const tabs = screen.getByRole('navigation', { name: "Summit '27" });
    // Same order as the public Lineup page.
    expect(within(tabs).getAllByRole('link').map((l) => l.textContent?.trim())).toEqual(['Keynote', 'Sponsors', 'Experts', 'Team']);
    await userEvent.click(within(tabs).getByRole('link', { name: /Team/ }));
    expect(screen.getByRole('heading', { level: 1, name: "Summit '27" })).toBeInTheDocument();
    expect(['Event Organizers', 'Developers', 'Ambassadors', 'EAF Team'].flatMap((name) => within(screen.getByRole('list', { name })).getAllByRole('listitem'))).toHaveLength(TEAM_MEMBERS.length);
    expect(screen.getByRole('heading', { name: 'Guhan Bala' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /CADathon/i })[0]).toHaveAttribute('href', '/team/tracks/cadathon');

    // Experts fills in from the database; with none yet it says so.
    await userEvent.click(within(tabs).getByRole('link', { name: /Experts/ }));
    expect(await screen.findByText(EXPERTS_EMPTY)).toBeInTheDocument();

    await userEvent.click(within(tabs).getByRole('link', { name: /Sponsors/ }));
    const tiers = screen.getByRole('list', { name: 'Sponsor tiers, highest first' });
    expect(within(tiers).getAllByRole('listitem').filter((li) => li.parentElement === tiers)).toHaveLength(SPONSOR_TIERS.length);
    expect(screen.getByRole('button', { name: /Donate/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Volunteer with EAF/ })).toHaveAttribute('href', EAF_VOLUNTEER_URL);
  });

  test('an unknown subtab opens Keynote', () => {
    renderAt('/summit-27/nope');
    expect(screen.getByRole('heading', { level: 1, name: "Summit '27" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Meet Festus/ })).toHaveAttribute('href', '/keynote');
  });

  test('sponsors show in their tier, and every tier has a spot for your company logo', () => {
    render(<SponsorTiers sponsors={[{ name: 'Acme', tier: 'Pillar', url: 'https://acme.test', logo: '/acme.png' }]} />);
    const pillar = screen.getByRole('list', { name: 'Pillar sponsors' });
    expect(within(pillar).getByRole('img', { name: 'Acme' })).toBeInTheDocument();
    const spots = screen.getAllByRole('button', { name: /^Your company logo could go here/ });
    expect(spots.map((b) => b.getAttribute('aria-label')!.split('become a ')[1])).toEqual(
      SPONSOR_TIERS.map((t) => `${t.name} sponsor`),
    );
  });
});

test("clicking Summit '27 itself goes to the landing page's Who makes the Summit happen? section", async () => {
  render(
    <MemoryRouter initialEntries={['/lineup']}>
      <Routes>
        <Route path="/lineup" element={<LandingNav />} />
        <Route path="/" element={<LandingTarget />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: "Summit '27" }));
  expect(screen.getByText('Landing, section lineup')).toBeInTheDocument();
});

function LandingTarget() {
  const { state } = useLocation();
  return <p>Landing, section {(state as { scrollTo?: string } | null)?.scrollTo}</p>;
}

test("on the Lineup page, Summit '27 shows as the current tab", () => {
  render(<MemoryRouter initialEntries={['/lineup']}><LandingNav /></MemoryRouter>);
  const nav = screen.getByRole('navigation', { name: 'Main' });
  expect(within(nav).getByRole('button', { name: "Summit '27" })).toHaveAttribute('aria-current', 'location');
  expect(within(nav).getByRole('button', { name: 'FAQ' })).not.toHaveAttribute('aria-current');
});
