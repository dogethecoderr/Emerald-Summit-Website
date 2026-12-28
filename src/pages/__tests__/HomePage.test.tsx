import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const state = vi.hoisted(() => ({
  role: 'attendee',
  spectating: [] as string[],
  own: [] as string[],
  date: null as string | null,
  showTimes: false,
}));

vi.mock('../../lib/supabase', () => ({ supabase: null, isSupabaseConfigured: false }));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { id: 'u1' } }, profile: { role: state.role, name: 'Sam Lee' }, loadingProfile: false }),
}));
vi.mock('../../services/auth', () => ({ needsProfileSetup: () => false }));
vi.mock('../../models/profileFields', () => ({ missingGateField: () => null }));
vi.mock('../../models/codeOfConduct', () => ({ needsCodeOfConduct: () => false }));
vi.mock('../../components/ExpertStatus', () => ({
  ExpertDeclinedDialog: () => null,
  ExpertPending: () => null,
  needsExpertApproval: () => false,
}));
vi.mock('../../context/ScheduleContext', () => ({
  ownScheduleKind: (role: string) =>
    role === 'participant' ? 'competing' : role === 'expert' ? 'judging' : role === 'volunteer' ? 'volunteering' : null,
  useSchedule: () => ({ listFor: () => state.own, spectating: state.spectating }),
}));
vi.mock('../../context/AnnouncementsContext', () => ({
  useAnnouncements: () => ({ announcements: [], canPost: false, isUnread: () => false, markRead: vi.fn() }),
}));
vi.mock('../../services/summitContent', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../services/summitContent')>(),
  useSummitContent: () => 0,
}));
vi.mock('../../services/summitStatus', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../services/summitStatus')>(),
  useSummitStatus: () => ({ date: state.date }),
}));
vi.mock('../../services/siteSwitches', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../services/siteSwitches')>(),
  useSiteSwitches: () => ({ registrationOpen: false, showTimes: state.showTimes, loaded: true }),
}));
vi.mock('../../components/AppShell', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('../../components/AnnouncementsPanel', () => ({ default: () => null }));
vi.mock('../../components/home/PhotoSlideshow', () => ({ default: () => null }));
vi.mock('../../components/home/QuoteCard', () => ({ default: () => null }));
vi.mock('../../components/home/LinksCard', () => ({ default: () => null }));
vi.mock('../../components/home/AboutSections', () => ({
  AboutAppCard: () => null,
  SupportEafCard: () => null,
}));
vi.mock('../RolesPage', () => ({ default: () => null }));
vi.mock('../../models/sessions', () => {
  const base = { track: 'techverse', trackName: 'Engineering', location: 'Lab', room: 'A', duration: '60 min' };
  return {
    MOCK_SESSIONS: [
      { ...base, id: 'a', title: 'Robotics Lab', time: '10:00 AM' },
      { ...base, id: 'b', title: 'Genetics Lab', time: '11:00 AM' },
      { ...base, id: 'c', title: 'Product Design', time: '1:00 PM' },
    ],
    sessionPlace: () => 'Room TBD',
    joinParts: (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · '),
  };
});

import HomePage from '../HomePage';

function renderHome() {
  return render(<MemoryRouter><HomePage /></MemoryRouter>);
}

beforeEach(() => {
  state.role = 'attendee';
  state.spectating = [];
  state.own = [];
  state.date = null;
  state.showTimes = false;
});

describe('Your day for spectators', () => {
  test('shows an empty day, not sample sessions, before they add any', () => {
    renderHome();
    expect(screen.getByText('No tracks yet')).toBeInTheDocument();
    expect(screen.queryByText('Robotics Lab')).not.toBeInTheDocument();
    expect(screen.queryByText('Genetics Lab')).not.toBeInTheDocument();
  });

  test('shows only the sessions they are spectating', () => {
    state.spectating = ['b'];
    renderHome();
    expect(screen.getAllByText('Genetics Lab').length).toBeGreaterThan(0);
    expect(screen.queryByText('Robotics Lab')).not.toBeInTheDocument();
    expect(screen.queryByText('Product Design')).not.toBeInTheDocument();
    expect(screen.getByText('Room TBD · Spectating')).toBeInTheDocument();
  });
});

describe('Up next', () => {
  const upNext = () => within(screen.getByRole('region', { name: 'Up next' }));

  test.each(['admin', 'volunteer', 'expert', 'participant', 'attendee'])('is the required keynote for %s, with or without tracks', (role) => {
    state.role = role;
    const { unmount } = renderHome();
    expect(upNext().getByText('Welcome and keynote')).toBeInTheDocument();
    expect(upNext().getByText('Up next · Required')).toBeInTheDocument();
    unmount();
    state.spectating = ['c', 'b'];
    renderHome();
    expect(upNext().getByText('Welcome and keynote')).toBeInTheDocument();
  });

  test('is the first track once the keynote has started', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 23, 9, 45), toFake: ['Date'] });
    state.date = '2027-01-23';
    state.showTimes = true;
    state.spectating = ['c', 'b'];
    renderHome();
    expect(upNext().getByText('Genetics Lab')).toBeInTheDocument();
    vi.useRealTimers();
  });
});

test('the countdown runs to the 9:30 keynote, not the first track', () => {
  vi.useFakeTimers({ now: new Date(2027, 0, 23, 8, 0), toFake: ['Date'] });
  state.date = '2027-01-23';
  state.showTimes = true;
  renderHome();
  expect(screen.getByRole('timer')).toHaveAccessibleName('0 days, 1 hours, 30 minutes until the Summit');
  vi.useRealTimers();
});

describe('The keynote in Your day', () => {
  test('is there before any track is added, and is not counted as one', () => {
    renderHome();
    expect(screen.getAllByText('Welcome and keynote')).toHaveLength(2);
    expect(screen.getByText('No tracks yet')).toBeInTheDocument();
    expect(screen.queryByText(/on your schedule\./)).not.toBeInTheDocument();
  });

  test('comes before the tracks', () => {
    state.spectating = ['b'];
    renderHome();
    expect(screen.getByText('You have 1 track on your schedule.')).toBeInTheDocument();
    const titles = screen.getAllByText(/^(Welcome and keynote|Genetics Lab)$/).map((el) => el.textContent);
    expect(titles).toEqual(['Welcome and keynote', 'Welcome and keynote', 'Genetics Lab']);
  });
});
