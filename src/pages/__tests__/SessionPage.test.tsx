import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ExhibitTeam } from '../../models/exhibitTeams';

const state = vi.hoisted(() => ({
  role: 'participant',
  grade: '11',
  allowEighth: false,
  spectateOnly: false,
  /** Which of the sample tracks are TechVerse exhibits. */
  exhibits: [] as string[],
  schedule: {
    mySchedule: [] as string[],
    expertSchedule: [] as string[],
    volunteerSchedule: [] as string[],
    spectating: [] as string[],
    exhibitTeams: [] as ExhibitTeam[],
    loading: false,
    scheduleError: null as string | null,
    reload: vi.fn().mockResolvedValue(undefined),
  },
  toggle: vi.fn(),
  manage: vi.fn(),
  preview: vi.fn(),
  replace: vi.fn(),
  project: vi.fn(),
  photos: vi.fn(),
  saveLinkedIn: vi.fn(),
  details: {} as Record<string, string>,
  /** Extra profile fields, e.g. an expert's BeAMentor state. */
  extra: {} as Record<string, unknown>,
}));

vi.mock('../../lib/supabase', () => ({ supabase: null, isSupabaseConfigured: false }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({
  session: { user: { id: 'me' } },
  profile: { id: 'me', name: 'Robo Expert', role: state.role, profile_setup_complete: true, expert_status: 'approved', details: { grade: state.grade, ...state.details }, ...state.extra },
  loadingProfile: false,
  refreshProfile: vi.fn().mockResolvedValue(undefined),
}) }));
vi.mock('../../services/auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../services/auth')>(),
  saveExpertLinkedIn: (...args: unknown[]) => state.saveLinkedIn(...args),
}));
vi.mock('../../context/ScheduleContext', () => ({ useSchedule: () => state.schedule }));
vi.mock('../../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
vi.mock('../../components/verse/FlowingBorder', () => ({ default: () => null }));
vi.mock('../../components/session/SessionRoster', () => ({ default: () => <p>Roster</p> }));
vi.mock('../../components/session/SessionVolunteers', () => ({ default: () => <p>Volunteers list</p> }));
vi.mock('../../components/session/SessionMetrics', () => ({ default: () => <p>Metrics view</p> }));
vi.mock('../../components/verse/ContentEditors', () => ({ SessionEditorDialog: () => null }));
vi.mock('../../services/summitContent', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../services/summitContent')>(),
  useSummitContent: () => 0,
  loadSummitContent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../services/sessionRegistration', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../services/sessionRegistration')>(),
  toggleRegistration: (...args: unknown[]) => state.toggle(...args),
  setSessionManage: (...args: unknown[]) => state.manage(...args),
  fetchMyProject: () => state.project(),
  fetchSessionExpertProfiles: vi.fn().mockResolvedValue([]),
  fetchMyAnswers: vi.fn().mockResolvedValue({}),
}));
vi.mock('../../services/organizer', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../services/organizer')>(),
  previewManagerAssignment: (...args: unknown[]) => state.preview(...args),
  assignManagerReplacingConflicts: (...args: unknown[]) => state.replace(...args),
}));
vi.mock('../../services/sessionPhotos', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../services/sessionPhotos')>(),
  fetchSessionPhotos: (...args: unknown[]) => state.photos(...args),
}));
vi.mock('../../models/sessions', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../models/sessions')>();
  return {
    ...real,
    MOCK_SESSIONS: [{
      id: 's1', title: 'Robot Showcase', track: 'techverse', trackName: 'Robots', speaker: '', time: '10:00 AM',
      start: '10:00', end: '11:00', location: 'Lab', room: 'Lab', duration: '60 min', description: 'Build robots.',
      capacity: 30, enrolled: 3, expertCapacity: 30, expertsEnrolled: 3, spectatorCap: 30, spectators: 3,
      volunteerCapacity: 0, volunteersEnrolled: 0, disciplineName: 'TechVerse', maxTeamSize: 4,
      questions: [{ id: 'q1', prompt: 'What will you bring?' }],
      get allowEighthGraders() { return state.allowEighth; },
      get spectateOnly() { return state.spectateOnly; },
      get teamExhibit() { return state.exhibits.includes('s1'); },
    }, {
      id: 's2', title: 'Drone Lab', track: 'techverse', trackName: 'Drones', speaker: '', time: '1:00 PM',
      start: '13:00', end: '14:00', location: 'Lab', room: 'Lab', duration: '60 min', description: 'Fly drones.',
      capacity: 20, enrolled: 5, expertCapacity: 20, expertsEnrolled: 0, spectatorCap: 20, spectators: 0,
      volunteerCapacity: 0, volunteersEnrolled: 0, disciplineName: 'TechVerse', maxTeamSize: 4,
      heroImageUrl: 'https://cdn/s2/hero.jpg',
    }, {
      id: 's3', title: 'Bio Lab', track: 'bioverse', trackName: 'Bio', speaker: '', time: '10:30 AM',
      start: '10:30', end: '11:30', location: 'Lab', room: 'Lab', duration: '60 min', description: 'Grow things.',
      capacity: 20, enrolled: 0, expertCapacity: 20, expertsEnrolled: 0, spectatorCap: 20, spectators: 0,
      volunteerCapacity: 0, volunteersEnrolled: 0, disciplineName: 'BioVerse', maxTeamSize: 4,
      get teamExhibit() { return state.exhibits.includes('s3'); },
    }],
  };
});

import SessionPage from '../SessionPage';
import { expertTrackNotice, LINKEDIN_ALREADY_ADDED, LINKEDIN_CHOICE, LINKEDIN_PLACES } from '../../models/expertLinkedIn';
import { OWN_CARD_PENDING_NOTE } from '../../components/session/SessionExperts';
import { REGISTRATION_CLOSED_MESSAGE, setSiteSwitchesForTests } from '../../services/siteSwitches';
import { SCHEDULE_CONFLICT_MESSAGE } from '../../hooks/useScheduleConflict';

function page() {
  return render(<MemoryRouter initialEntries={['/sessions/s1']}><Routes><Route path="/sessions/:id" element={<SessionPage />} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
  state.role = 'participant';
  state.grade = '11';
  state.allowEighth = false;
  state.spectateOnly = false;
  state.schedule.mySchedule = [];
  state.schedule.volunteerSchedule = [];
  state.schedule.expertSchedule = [];
  state.extra = {};
  state.schedule.spectating = [];
  state.schedule.exhibitTeams = [];
  state.exhibits = [];
  state.project.mockResolvedValue(null);
  state.photos.mockResolvedValue([]);
  state.toggle.mockResolvedValue({ outcome: 'added', teamCode: null });
  state.saveLinkedIn.mockResolvedValue(undefined);
  state.details = {};
  setSiteSwitchesForTests({ registrationOpen: true, showTimes: true });
});

test('the Summit logo next to Back takes you home', () => {
  page();
  const home = screen.getByRole('link', { name: 'Emerald Summit ’27, back to home' });
  expect(home).toHaveAttribute('href', '/home');
  expect(home).toHaveTextContent('Emerald Summit ’27');
});

describe('while registration is closed and times are hidden', () => {
  beforeEach(() => setSiteSwitchesForTests({ registrationOpen: false, showTimes: false }));

  test('"Add to my day" is greyed out, explains why, and registers nothing', async () => {
    const user = userEvent.setup();
    page();
    const add = screen.getByRole('button', { name: 'Add to my day' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('tooltip')).toHaveTextContent(REGISTRATION_CLOSED_MESSAGE);
    await user.click(add);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(state.toggle).not.toHaveBeenCalled();
  });

  test('the session time reads TBD', () => {
    page();
    expect(screen.getByText('Time TBD')).toBeInTheDocument();
    expect(screen.queryByText(/10:00 AM/)).not.toBeInTheDocument();
  });

  test('a backend that never answered keeps both off', async () => {
    setSiteSwitchesForTests(null);
    const { fetchSiteSwitches } = await import('../../services/siteSwitches');
    // supabase is mocked as null here, like a failed read.
    expect(await fetchSiteSwitches()).toEqual({
      registrationOpen: false, showTimes: false, maxParticipating: null, scheduleConflictsOn: false, loaded: true,
    });
  });
});

describe('while time conflicts are on', () => {
  beforeEach(() => setSiteSwitchesForTests({ registrationOpen: true, showTimes: true, scheduleConflictsOn: true }));

  test('a track that clashes with my day has "Add to my day" greyed out, with why on hover', async () => {
    state.schedule.spectating = ['s3'];
    const user = userEvent.setup();
    page();
    const add = screen.getByRole('button', { name: 'Add to my day' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('tooltip')).toHaveTextContent(SCHEDULE_CONFLICT_MESSAGE);
    await user.click(add);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(state.toggle).not.toHaveBeenCalled();
  });

  test('a track that fits stays addable', () => {
    state.schedule.mySchedule = ['s2'];
    page();
    expect(screen.getByRole('button', { name: 'Add to my day' })).not.toHaveAttribute('aria-disabled');
  });
});

describe('exhibiting as a team', () => {
  // s1 is 10:00 to 11:00, s3 10:30 to 11:30.
  const team = (over: Partial<ExhibitTeam> = {}): ExhibitTeam => ({
    sessionId: 's3', title: 'Bio Lab', projectName: 'Solar Car', teamCode: 'TV4821', gaps: [],
    members: [{ name: 'Me', isMe: true, away: [] }, { name: 'Ben', isMe: false, away: [] }],
    ...over,
  });
  beforeEach(() => {
    setSiteSwitchesForTests({ registrationOpen: true, showTimes: true, scheduleConflictsOn: true });
    state.exhibits = ['s3'];
    state.schedule.mySchedule = ['s3'];
    state.schedule.exhibitTeams = [team()];
  });

  test('another track at the same time warns first, then adds it once confirmed', async () => {
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    const dialog = await screen.findByRole('dialog', { name: "You'll be away from your exhibit" });
    expect(dialog).toHaveTextContent('"Robot Showcase" is from 10:00 AM to 11:00 AM, during "Bio Lab", where your team is exhibiting "Solar Car".');
    expect(dialog).toHaveTextContent("can't be left completely unattended, or it will be taken down");
    expect(dialog).toHaveTextContent("please make sure you've agreed with Ben on who will be there while you're away");
    expect(dialog).toHaveTextContent("If you add this, Ben will be notified that you'll be away, and when.");
    expect(dialog).not.toHaveTextContent('nobody would be');
    await user.click(within(dialog).getByRole('button', { name: 'Add it anyway' }));
    await user.click(await screen.findByRole('button', { name: /Spectate/ }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', expect.objectContaining({ add: true, type: 'spectator', confirmOverlap: true })));
  });

  test('going back adds nothing', async () => {
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(await screen.findByRole('button', { name: 'Go back' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(state.toggle).not.toHaveBeenCalled();
  });

  test('says when nobody would be at the exhibit', async () => {
    state.schedule.exhibitTeams = [team({ members: [{ name: 'Me', isMe: true, away: [] }, { name: 'Ben', isMe: false, away: [[645, 690]] }] })];
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    expect(await screen.findByText(/nobody would be at your exhibit from 10:45 AM to 11:00 AM/)).toBeInTheDocument();
  });

  test('exhibiting solo, the time conflict stays', () => {
    state.schedule.exhibitTeams = [];
    page();
    expect(screen.getByRole('button', { name: 'Add to my day' })).toHaveAttribute('aria-disabled', 'true');
  });

  test('a second track at the same time as another one of mine still conflicts', () => {
    state.schedule.exhibitTeams = [];
    state.schedule.mySchedule = [];
    state.schedule.spectating = ['s3'];
    page();
    expect(screen.getByRole('button', { name: 'Add to my day' })).toHaveAttribute('aria-disabled', 'true');
  });

  test('joining an exhibit over a track I already have only works with a team, and warns', async () => {
    state.exhibits = ['s1'];
    state.schedule.exhibitTeams = [];
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    expect(await screen.findByRole('button', { name: /Spectate/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Participate/ }));
    expect(screen.getByRole('radio', { name: 'Solo' })).toBeDisabled();
    expect(screen.getByText(/You have "Bio Lab" at the same time, so you can only be at this exhibit with a team/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Create' }));
    await user.type(screen.getByLabelText('What is your project name?'), 'Rover');
    await user.type(screen.getByLabelText('What will you bring?'), 'A laptop');
    await user.click(screen.getByRole('button', { name: 'Confirm and add' }));
    expect(state.toggle).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog', { name: "You'll be away from your exhibit" });
    expect(dialog).toHaveTextContent('"Bio Lab" from 10:30 AM to 11:30 AM is already on your day, during "Robot Showcase".');
    await user.click(within(dialog).getByRole('button', { name: 'Add it anyway' }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', expect.objectContaining({
      type: 'participant', project: { action: 'createTeam', projectName: 'Rover' }, confirmOverlap: true,
    })));
  });

  test("the exhibit's page lists who is away and when nobody is there", async () => {
    state.exhibits = ['s1'];
    state.schedule.mySchedule = ['s1'];
    state.schedule.spectating = ['s3'];
    state.schedule.exhibitTeams = [team({
      sessionId: 's1', title: 'Robot Showcase', gaps: [[630, 645]],
      members: [{ name: 'Me', isMe: true, away: [[630, 660]] }, { name: 'Ben', isMe: false, away: [[600, 645]] }],
    })];
    page();
    const note = await screen.findByRole('note', { name: 'Who is away from your exhibit' });
    expect(note).toHaveTextContent('You: 10:30 AM to 11:00 AM');
    expect(note).toHaveTextContent('Ben: 10:00 AM to 10:45 AM');
    expect(note).toHaveTextContent('nobody on your team will be at your exhibit from 10:30 AM to 10:45 AM');
  });
});

describe('with time conflicts off', () => {
  test('a clashing track can still be added', () => {
    state.schedule.spectating = ['s3'];
    page();
    expect(screen.getByRole('button', { name: 'Add to my day' })).not.toHaveAttribute('aria-disabled');
  });
});

describe('session page', () => {
  test('suggests another session in the discipline that fits, with its photo', async () => {
    const { container } = page();
    expect(screen.getByRole('heading', { name: 'Tracks similar to this' })).toBeInTheDocument();
    expect(screen.getByText('More in TechVerse that fit an open slot on your schedule.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Drone Lab' })).toBeInTheDocument();
    expect(screen.getByText('1:00 PM – 2:00 PM · 15 seats left')).toBeInTheDocument();
    expect(container.querySelector('img[src="https://cdn/s2/hero.jpg"]')).not.toBeNull();
  });

  test("doesn't suggest a session that's already on my day", () => {
    state.schedule.mySchedule = ['s2'];
    page();
    expect(screen.queryByRole('heading', { name: 'Tracks similar to this' })).not.toBeInTheDocument();
  });

  test("with no hero set, the first photo is the banner and the rest are the gallery", async () => {
    state.photos.mockResolvedValue([
      { name: 'p_1.jpg', url: 'https://cdn/s1/p_1.jpg' },
      { name: 'p_2.jpg', url: 'https://cdn/s1/p_2.jpg' },
    ]);
    state.schedule.mySchedule = ['s2'];
    const { container } = page();
    expect(await screen.findByRole('heading', { name: 'Gallery' })).toBeInTheDocument();
    expect(state.photos).toHaveBeenCalledWith('s1');
    expect([...container.querySelectorAll('img:not([src="/brand/summit-logo.png"])')].map((i) => i.getAttribute('src')))
      .toEqual(['https://cdn/s1/p_1.jpg', 'https://cdn/s1/p_2.jpg']);
  });

  test('a session without photos has no banner and no gallery', async () => {
    state.schedule.mySchedule = ['s2'];
    const { container } = page();
    await waitFor(() => expect(state.photos).toHaveBeenCalled());
    expect(container.querySelector('img:not([src="/brand/summit-logo.png"])')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Gallery' })).not.toBeInTheDocument();
  });

  test('participating asks the project question and the session\'s questions first', async () => {
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Participate/ }));
    await user.click(screen.getByRole('radio', { name: 'Solo' }));
    await user.click(screen.getByRole('button', { name: 'Confirm and add' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your project name.');
    await user.type(screen.getByLabelText('What is your project name?'), 'Line follower');
    await user.click(screen.getByRole('button', { name: 'Confirm and add' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please answer every question.');
    await user.type(screen.getByLabelText('What will you bring?'), 'A laptop');
    await user.click(screen.getByRole('button', { name: 'Confirm and add' }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', {
      add: true,
      type: 'participant',
      answers: { q1: 'A laptop' },
      project: { action: 'solo', projectName: 'Line follower' },
    }));
  });

  test('an expert waiting for BeAMentor verification is told when their card goes public, and sees it marked as only theirs', async () => {
    state.role = 'expert';
    state.extra = { beamentor_submitted_at: '2026-12-01T10:00:00Z', beamentor_verified_at: null };
    state.details = { title: 'Robotics Engineer' };
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Serve as an expert/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(expertTrackNotice('Robot Showcase', false));
    expect(dialog).toHaveTextContent('once a Summit organizer verifies your expert profile');
  });

  test('on a track they serve in, an unverified expert sees their own card with the reason nobody else does', async () => {
    state.role = 'expert';
    state.extra = { beamentor_submitted_at: '2026-12-01T10:00:00Z', beamentor_verified_at: null };
    state.details = { title: 'Robotics Engineer' };
    state.schedule.expertSchedule = ['s1'];
    page();
    expect(await screen.findByRole('heading', { name: 'Expert' })).toBeInTheDocument();
    expect(screen.getByText('Robo Expert')).toBeInTheDocument();
    expect(screen.getByText(OWN_CARD_PENDING_NOTE)).toBeInTheDocument();
  });

  test('a verified expert sees no "only you" note', async () => {
    state.role = 'expert';
    state.extra = { beamentor_submitted_at: '2026-12-01T10:00:00Z', beamentor_verified_at: '2026-12-02T10:00:00Z' };
    state.schedule.expertSchedule = ['s1'];
    page();
    await screen.findByRole('heading', { name: 'Robot Showcase' });
    expect(screen.queryByText(OWN_CARD_PENDING_NOTE)).not.toBeInTheDocument();
  });

  test('serving as an expert says who sees their profile and asks about LinkedIn first', async () => {
    state.role = 'expert';
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Serve as an expert/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(expertTrackNotice('Robot Showcase'));
    await user.click(within(dialog).getByRole('button', { name: 'Serve in this track' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(LINKEDIN_CHOICE.chooseError);
    await user.click(within(dialog).getByRole('radio', { name: LINKEDIN_CHOICE.yes }));
    await user.type(within(dialog).getByLabelText(LINKEDIN_CHOICE.urlLabel), 'linkedin.com/in/robo-expert');
    await user.click(within(dialog).getByRole('button', { name: 'Serve in this track' }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', expect.objectContaining({ add: true, type: 'expert' })));
    expect(state.saveLinkedIn).toHaveBeenCalledWith({ linkedin_visible: 'yes', linkedin_url: 'https://www.linkedin.com/in/robo-expert' });
  });

  test('an expert who already answered keeps their answer and is not saved again', async () => {
    state.role = 'expert';
    state.details = { linkedin_visible: 'no', linkedin_url: '' };
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Serve as an expert/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('radio', { name: LINKEDIN_CHOICE.no })).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Serve in this track' }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', expect.objectContaining({ type: 'expert' })));
    expect(state.saveLinkedIn).not.toHaveBeenCalled();
  });

  test('an expert who already attached their LinkedIn is told it shows here too, and can change it', async () => {
    state.role = 'expert';
    state.details = { linkedin_visible: 'yes', linkedin_url: 'https://www.linkedin.com/in/robo-expert' };
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Serve as an expert/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('radio')).toBeNull();
    expect(dialog).toHaveTextContent(LINKEDIN_ALREADY_ADDED.body);
    expect(dialog).toHaveTextContent(LINKEDIN_PLACES);
    expect(within(dialog).getByRole('link', { name: 'linkedin.com/in/robo-expert' })).toHaveAttribute('href', 'https://www.linkedin.com/in/robo-expert');
    await user.click(within(dialog).getByRole('button', { name: LINKEDIN_ALREADY_ADDED.change }));
    expect(within(dialog).getByRole('radio', { name: LINKEDIN_CHOICE.yes })).toBeChecked();
    expect(dialog).toHaveTextContent(LINKEDIN_CHOICE.prompt);
    await user.click(within(dialog).getByRole('button', { name: 'Serve in this track' }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', expect.objectContaining({ type: 'expert' })));
    expect(state.saveLinkedIn).not.toHaveBeenCalled();
  });

  test('a parent or spectator is added straight as a spectator', async () => {
    state.role = 'attendee';
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', expect.objectContaining({ add: true, type: 'spectator' })));
  });

  test('a time clash shows the app\'s wording', async () => {
    state.toggle.mockResolvedValue({ outcome: 'conflict', conflictingTitle: 'Bio Lab', conflictKind: 'registered' });
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Spectate/ }));
    expect(await screen.findByText('Time conflict')).toBeInTheDocument();
    expect(screen.getByText(/overlaps with "Bio Lab"/)).toBeInTheDocument();
  });

  test('a team owner picks a new owner before removing the session', async () => {
    state.schedule.mySchedule = ['s1'];
    state.project.mockResolvedValue({
      isTeam: true, projectName: 'Rover', teamCode: 'TV1234', isOwner: true, maxTeamSize: 4,
      members: [{ id: 'me', name: 'Me', isOwner: true }, { id: 'pal', name: 'Pal', isOwner: false }],
    });
    state.toggle.mockResolvedValue({ outcome: 'removed' });
    const user = userEvent.setup();
    page();
    expect(await screen.findByText('TV1234')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove from my day' }));
    await user.click(await screen.findByRole('button', { name: 'Pal' }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', { add: false, newOwnerId: 'pal' }));
  });

  test('admins get the organizer tabs; participants don\'t', async () => {
    page();
    expect(screen.queryByRole('tab', { name: 'Participants' })).not.toBeInTheDocument();
  });

  test('admins see Participants, Experts, Volunteers and Metrics', () => {
    state.role = 'admin';
    page();
    for (const name of ['Session', 'Participants', 'Experts', 'Volunteers', 'Metrics']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument();
    }
  });
});

describe('an admin managing a session they are busy for', () => {
  const bioLab = {
    sessionId: 's9', title: 'Bio Lab', kind: 'registered', participationType: 'spectator',
    teamName: null, teamOwner: false, teammates: 0,
  };
  beforeEach(() => {
    state.role = 'admin';
    state.manage.mockResolvedValue({ outcome: 'conflict', conflictingTitle: 'Bio Lab', conflictKind: 'registered' });
    state.preview.mockResolvedValue([bioLab]);
    state.replace.mockResolvedValue([bioLab]);
  });

  test('sees what managing replaces, then "Manage instead" replaces it', async () => {
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Manage this track/ }));
    expect(await screen.findByText('Replace what you’re doing?')).toBeInTheDocument();
    expect(screen.getByText(/"Bio Lab", where you're signed up to spectate./)).toBeInTheDocument();
    expect(state.preview).toHaveBeenCalledWith('s1', 'me');
    await user.click(screen.getByRole('button', { name: 'Manage instead' }));
    await waitFor(() => expect(state.replace).toHaveBeenCalledWith('s1', 'me'));
    expect(state.schedule.reload).toHaveBeenCalled();
  });

  test('their own sign-up for this track is replaced too', async () => {
    state.manage.mockResolvedValue({ outcome: 'conflict', conflictingTitle: 'Robot Showcase', conflictKind: 'registered_this' });
    state.preview.mockResolvedValue([{ ...bioLab, sessionId: 's1', title: 'Robot Showcase', kind: 'registered_this', participationType: 'participant' }]);
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Manage this track/ }));
    expect(await screen.findByText(/Your sign-up to participate in this track. You'll manage it instead./)).toBeInTheDocument();
  });

  test('before the SQL is run, the old refusal stays', async () => {
    state.preview.mockResolvedValue(null);
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    await user.click(screen.getByRole('button', { name: /Manage this track/ }));
    expect(await screen.findByText(/overlaps with "Bio Lab"/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Manage instead' })).not.toBeInTheDocument();
  });
});

describe('8th graders', () => {
  test("can only spectate a session that isn't open to them", async () => {
    state.grade = '8th';
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    expect(screen.queryByRole('button', { name: /Participate/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/8th grader/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Spectate/ }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', expect.objectContaining({ add: true, type: 'spectator' })));
  });

  test('participate like anyone else where the leads allowed it', async () => {
    state.grade = '8';
    state.allowEighth = true;
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    const participate = screen.getByRole('button', { name: /Participate/ });
    expect(participate).toBeEnabled();
    expect(participate).not.toHaveTextContent(/8th/);
  });

  test('younger students can spectate but not participate, even where 8th graders can', async () => {
    state.grade = '7';
    state.allowEighth = true;
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    expect(screen.queryByRole('button', { name: /Participate/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Spectate/ })).toBeEnabled();
  });
});

describe('spectate-only tracks', () => {
  test('say so, offer no Participate, and still let people spectate', async () => {
    state.spectateOnly = true;
    const user = userEvent.setup();
    page();
    expect(screen.getByText('Spectate only')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    expect(screen.queryByRole('button', { name: /Participate/ })).not.toBeInTheDocument();
    // The chooser names the track and says why Participate is missing.
    expect(screen.getByRole('heading', { name: 'Add Robot Showcase to my day' })).toBeInTheDocument();
    expect(screen.getByText(/This track only allows spectating since it is a fireside chat/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Spectate/ }));
    await waitFor(() => expect(state.toggle).toHaveBeenCalledWith('s1', expect.objectContaining({ add: true, type: 'spectator' })));
  });

  test('other tracks still offer Participate', async () => {
    const user = userEvent.setup();
    page();
    expect(screen.queryByText('Spectate only')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add to my day' }));
    expect(screen.getByRole('button', { name: /Participate/ })).toBeEnabled();
    expect(screen.queryByText(/This track only allows spectating since it is a fireside chat/)).not.toBeInTheDocument();
  });
});
