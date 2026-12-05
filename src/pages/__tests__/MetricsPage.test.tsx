import { describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MetricsPage from '../MetricsPage';
import { MOCK_SESSIONS } from '../../models/sessions';
import type { MetricsPerson, SummitMetrics } from '../../models/metrics';

const [s1, s2, s3] = MOCK_SESSIONS.filter((s) => s.track !== 'keynote');
const person = (p: Partial<MetricsPerson> & Pick<MetricsPerson, 'id' | 'role' | 'name'>): MetricsPerson =>
  ({ email: null, school: 'No school given', grade: 'No grade given', expertStage: null, ...p });
const data: SummitMetrics = {
  people: [
    person({ id: 'a', role: 'participant', name: 'Ana Ito', email: 'ana@example.com', school: 'Dublin High School', grade: '10' }),
    person({ id: 'b', role: 'participant', name: 'Bo Li', school: 'Dublin High School', grade: '11' }),
    person({ id: 'idle', role: 'participant', name: 'Idle Ida', school: 'Emerald High School', grade: '11' }),
    person({ id: 'e', role: 'expert', name: 'Eve Expert', expertStage: 'verified' }),
    person({ id: 'w', role: 'expert', name: 'Wes Waiting', expertStage: 'not_verified' }),
  ],
  registrations: [
    { userId: 'a', sessionId: s1.id, disciplineId: 'tech', disciplineName: 'Tech', type: 'participant' },
    { userId: 'a', sessionId: s3.id, disciplineId: 'tech', disciplineName: 'Tech', type: 'spectator' },
    { userId: 'b', sessionId: s1.id, disciplineId: 'tech', disciplineName: 'Tech', type: 'spectator' },
    { userId: 'e', sessionId: s1.id, disciplineId: 'tech', disciplineName: 'Tech', type: 'expert' },
  ],
  testAccountsExcluded: 3,
};

vi.mock('../../components/AppShell', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../../hooks/useRequireProfile', () => ({ useRequireRole: () => ({ ready: true, redirect: null }) }));
vi.mock('../../services/organizer', () => ({ fetchSummitMetrics: async () => data }));
vi.mock('../../services/summitContent', () => ({
  contentSource: () => 'database',
  useSummitContent: () => 0,
  toMinutes: () => NaN,
}));
vi.mock('../../services/siteSwitches', () => ({ useSiteSwitches: () => ({ showTimes: false }) }));

const tile = (label: string) => screen.getByText(label, { selector: 'p' }).previousElementSibling?.textContent;

describe('Organizer metrics', () => {
  test('participants and spectators: people in a track, counted once, with test accounts noted', async () => {
    render(<MemoryRouter><MetricsPage /></MemoryRouter>);
    await screen.findByText('Signed up for a track');
    expect(screen.getByText('3 test accounts are not counted anywhere on this page.')).toBeInTheDocument();
    expect(tile('Signed up for a track')).toBe('2');
    expect(tile('Participating')).toBe('1');
    expect(tile('Spectating')).toBe('2');
    expect(tile('Schools')).toBe('1');

    const list = screen.getByRole('heading', { name: 'Who is signed up' }).parentElement!;
    expect(within(list).getByText('Ana Ito')).toBeInTheDocument();
    expect(within(list).getByText('Bo Li')).toBeInTheDocument();
    expect(within(list).queryByText('Idle Ida')).toBeNull();
    expect(within(list).queryByText('Eve Expert')).toBeNull();

    // The three totals, side by side: 2 people, 2 person-discipline pairs (both Tech), 3 track sign-ups.
    const how = screen.getByRole('region', { name: 'How the numbers add up' });
    expect([...how.querySelectorAll('dt')].map((d) => d.textContent)).toEqual(['2', '2', '3']);
    expect(within(how).getByText('track sign-ups')).toBeInTheDocument();

    // Idle Ida finished sign-up as a participant but is in no track.
    expect(tile('Participant accounts in no track')).toBe('1');
    expect(screen.getByText('Of 3 participant accounts')).toBeInTheDocument();
    expect(tile('Spectator accounts in no track')).toBe('0');
    await userEvent.click(screen.getByRole('button', { name: 'Show who (1)' }));
    const idle = screen.getByRole('heading', { name: 'Signed up for the Summit, but not in a track' }).parentElement!;
    expect(within(idle).getByText('Idle Ida')).toBeInTheDocument();

    // Everyone is from one school, so the school grids would repeat the bar lists.
    expect(screen.getByRole('heading', { name: 'Interest by discipline' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Disciplines by school' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Grades by school' })).toBeNull();

    // Opening a name shows their schedule, both tracks, with how they joined each.
    await userEvent.click(within(list).getByRole('button', { name: /Ana Ito/ }));
    const day = within(list).getByRole('list', { name: "Ana Ito's schedule" });
    expect(within(day).getByRole('link', { name: s1.title })).toBeInTheDocument();
    expect(within(day).getByRole('link', { name: s3.title })).toBeInTheDocument();
    expect(within(day).getByText('Participating')).toBeInTheDocument();
    expect(within(day).getByText('Spectating')).toBeInTheDocument();
    expect(within(list).getByRole('link', { name: 'ana@example.com' })).toHaveAttribute('href', 'mailto:ana@example.com');

    // Participating narrows the list to people participating somewhere.
    await userEvent.click(screen.getByRole('radio', { name: /Participating/ }));
    expect(within(list).getByText('Ana Ito')).toBeInTheDocument();
    expect(within(list).queryByText('Bo Li')).toBeNull();

    await userEvent.type(within(list).getByRole('searchbox'), 'zzz');
    expect(within(list).getByText(/No participants match/)).toBeInTheDocument();
  });

  test('experts have their own tab with verification and tracks', async () => {
    render(<MemoryRouter initialEntries={['/admin/metrics?view=experts']}><MetricsPage /></MemoryRouter>);
    await screen.findByText('Expert accounts');
    expect(tile('Expert accounts')).toBe('2');
    expect(tile('Verified')).toBe('1');
    expect(tile('Not verified')).toBe('1');
    expect(tile('Serving in a track')).toBe('1');
    expect(screen.getByRole('link', { name: 'Verify experts' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: s2.title })).toBeInTheDocument();

    const list = screen.getByRole('heading', { name: 'Experts' }).parentElement!;
    expect(within(list).getByText('Eve Expert')).toBeInTheDocument();
    expect(within(list).getByText('Wes Waiting')).toBeInTheDocument();
    expect(within(list).getByText('No tracks')).toBeInTheDocument();
    expect(tile('Not in a track yet')).toBe('1');
  });
});
