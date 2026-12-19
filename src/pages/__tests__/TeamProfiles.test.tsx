import type { ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import { notificationLink, TEAM_NOTICE_TITLE } from '../../models/notifications';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TeamProfilesPage, { TEAM_NOT_READY } from '../TeamProfilesPage';
import TeamProfileSection from '../../components/TeamProfileSection';
import type { AdminTeamMember } from '../../services/team';

const state = vi.hoisted(() => ({
  profile: { id: 'user-1', name: 'Theo Chourey', role: 'volunteer' } as Record<string, unknown>,
  adminTeam: vi.fn(),
  find: vi.fn(),
  link: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
  mine: vi.fn(),
  editMine: vi.fn(),
  upload: vi.fn(),
}));
vi.mock('../../models/sessions', async (orig) => ({
  ...(await orig<typeof import('../../models/sessions')>()),
  MOCK_SESSIONS: [
    { id: 'hs-2', title: 'Health Sciences (Part 2)', track: 'biosphere', time: '11:00 AM', capacity: 20, enrolled: 0 },
    { id: 'hs-1', title: 'Health Sciences (Part 1)', track: 'biosphere', time: '9:30 AM', capacity: 20, enrolled: 0 },
    { id: 'gen', title: 'Genetics', track: 'biosphere', time: '1:00 PM', capacity: 20, enrolled: 0 },
  ],
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ profile: state.profile }) }));
vi.mock('../../components/AppShell', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../../hooks/useRequireProfile', () => ({ useRequireRole: () => ({ ready: true, redirect: null, roleName: 'admin' }) }));
vi.mock('../../services/auth', () => ({
  expertPhotoProblem: () => null,
  uploadTeamPhoto: (f: File, folder: string) => state.upload(f, folder),
  removeOtherPhotos: vi.fn(),
  TEAM_PHOTO_BUCKET: 'team_photos',
}));
vi.mock('../../services/team', async (orig) => ({
  ...(await orig<typeof import('../../services/team')>()),
  fetchAdminTeam: () => state.adminTeam(),
  findAccounts: (q: string) => state.find(q),
  linkTeamMember: (id: string, user: string | null) => state.link(id, user),
  saveTeamMember: (id: string | null, f: unknown) => state.save(id, f),
  deleteTeamMember: (id: string) => state.remove(id),
  fetchMyTeamMember: () => state.mine(),
  editMyTeamProfile: (bio: string, photo: string) => state.editMine(bio, photo),
}));

const row = (over: Partial<AdminTeamMember>): AdminTeamMember => ({
  id: 'x', name: 'X', role: '', section: 'ambassadors', bio: '', affiliations: [], mentions: [],
  account: null, suggested: null, unknownAffiliations: [], ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  state.profile = { id: 'user-1', name: 'Theo Chourey', role: 'volunteer' };
  state.link.mockResolvedValue('ok');
  state.save.mockResolvedValue('new-id');
  state.remove.mockResolvedValue(undefined);
  state.find.mockResolvedValue([]);
  state.mine.mockResolvedValue(null);
  state.editMine.mockResolvedValue(true);
});

describe('admin Team profiles page', () => {
  test('lists profiles by section with their account, and links a matching account in one click', async () => {
    state.adminTeam.mockResolvedValue([
      row({ id: 'deep-shah', name: 'Deep Shah', role: 'Ambassador Lead', leadsSection: true, suggested: { id: 'u-deep', name: 'Deep Shah', email: 'deep@example.com', role: 'volunteer' } }),
      row({ id: 'nysha-singhal', name: 'Nysha Singhal', section: 'organizers', account: { id: 'u-n', name: 'Nysha Singhal', email: 'nysha@example.com', role: 'participant' } }),
    ]);
    const user = userEvent.setup();
    render(<MemoryRouter><TeamProfilesPage /></MemoryRouter>);
    expect(await screen.findByText('1 of 2 profiles are linked to an account.')).toBeInTheDocument();
    const nysha = screen.getByRole('article', { name: 'Nysha Singhal' });
    expect(nysha).toHaveTextContent('Linked to Nysha Singhal · nysha@example.com');
    expect(within(screen.getByRole('region', { name: 'Event Organizers' })).getByText('Nysha Singhal')).toBeInTheDocument();
    const deep = screen.getByRole('article', { name: 'Deep Shah' });
    expect(deep).toHaveTextContent('Matching account: Deep Shah · deep@example.com');
    await user.click(within(deep).getByRole('button', { name: 'Link Deep Shah' }));
    expect(state.link).toHaveBeenCalledWith('deep-shah', 'u-deep');
    await user.click(within(nysha).getByRole('button', { name: 'Unlink' }));
    expect(state.link).toHaveBeenCalledWith('nysha-singhal', null);
  });

  test('searches for another account; accounts linked elsewhere cannot be picked', async () => {
    state.adminTeam.mockResolvedValue([row({ id: 'riddhi-krishnan', name: 'Riddhi Krishnan', section: 'organizers' })]);
    state.find.mockResolvedValue([
      { id: 'u-1', name: 'Riddhi Krishnan', email: 'r1@example.com', role: 'admin', teamId: null },
      { id: 'u-2', name: 'Riddhi K', email: 'r2@example.com', role: 'participant', teamId: 'someone-else' },
    ]);
    const user = userEvent.setup();
    render(<MemoryRouter><TeamProfilesPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Link account' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(state.find).toHaveBeenCalledWith('Riddhi Krishnan'));
    const accounts = await within(dialog).findAllByRole('listitem');
    expect(accounts[1]).toHaveTextContent('Already linked to another Team profile.');
    expect(within(accounts[1]).getByRole('button', { name: 'Link' })).toBeDisabled();
    await user.click(within(accounts[0]).getByRole('button', { name: 'Link' }));
    expect(state.link).toHaveBeenCalledWith('riddhi-krishnan', 'u-1');
  });

  test('admins edit every field, including role, section and the tracks someone leads', async () => {
    state.adminTeam.mockResolvedValue([row({ id: 'yusuf-othman', name: 'Yusuf Othman', role: 'Health Sciences Track Lead', bio: 'Hi', affiliations: ['health-sciences'], unknownAffiliations: ['future-track'] })]);
    state.save.mockResolvedValue('yusuf-othman');
    const user = userEvent.setup();
    render(<MemoryRouter><TeamProfilesPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: /Edit profile/ }));
    const dialog = await screen.findByRole('dialog');
    await user.clear(within(dialog).getByLabelText('Role'));
    await user.type(within(dialog).getByLabelText('Role'), 'BioSphere Discipline Lead');
    await user.selectOptions(within(dialog).getByLabelText('Section on the Team page'), 'organizers');
    await user.click(within(dialog).getByRole('checkbox', { name: /List them first/ }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'BioSphere (discipline lead)' }));
    // Every track is listed, each Part on its own, by time; the old "Health Sciences" key ticks both Parts.
    const choices = within(dialog).getAllByRole('checkbox').map((c) => c.closest('label')?.textContent);
    expect(choices).toEqual(expect.arrayContaining(['Health Sciences (Part 1)', 'Health Sciences (Part 2)', 'Genetics']));
    expect(within(dialog).getByRole('checkbox', { name: 'Health Sciences (Part 1)' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Health Sciences (Part 2)' })).toBeChecked();
    await user.click(within(dialog).getByRole('checkbox', { name: 'Health Sciences (Part 1)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith('yusuf-othman', {
      name: 'Yusuf Othman', role: 'BioSphere Discipline Lead', section: 'organizers', leads_section: true,
      photo_url: '', bio: 'Hi', affiliations: ['session:hs-2', 'biosphere', 'future-track'],
    });
  });

  test('adds and removes people', async () => {
    state.adminTeam.mockResolvedValue([row({ id: 'veena', name: 'Veena', section: 'eaf' })]);
    const user = userEvent.setup();
    render(<MemoryRouter><TeamProfilesPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: /Add person/ }));
    let dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(state.save).not.toHaveBeenCalled();
    await user.type(within(dialog).getByLabelText('Full name'), 'New Lead');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(state.save).toHaveBeenCalledWith(null, expect.objectContaining({ name: 'New Lead', section: 'ambassadors', affiliations: [] }));

    await user.click(within(screen.getByRole('article', { name: 'Veena' })).getByRole('button', { name: /Edit profile/ }));
    dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Remove from Team' }));
    expect(dialog).toHaveTextContent('Their account stays as it is.');
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));
    expect(state.remove).toHaveBeenCalledWith('veena');
  });

  test('says so before the database update runs', async () => {
    state.adminTeam.mockRejectedValue(new Error('Could not find the function public.admin_team_members in the schema cache'));
    render(<MemoryRouter><TeamProfilesPage /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent(TEAM_NOT_READY);
  });
});

describe('a linked member', () => {
  test("the \"You're on the Summit Team\" notification opens their Team profile", () => {
    expect(notificationLink({ id: 'n1', kind: 'notice', title: TEAM_NOTICE_TITLE, body: 'Check your Team profile.' })).toBe('/account/edit#team-profile');
    expect(notificationLink({ id: 'n2', kind: 'notice', title: 'Something else', body: '' })).toBeNull();
  });


  const theo = { id: 'theo-chourey', name: 'Theo Chourey', role: 'ImagineX Co-Discipline Lead', section: 'ambassadors' as const, bio: 'Old bio', affiliations: ['imaginex' as const], mentions: [] };

  test('changes their own bio in Edit profile; their role is shown as set by the Summit team', async () => {
    state.profile = { id: 'user-3', name: 'Theo Chourey', role: 'volunteer' };
    state.mine.mockResolvedValue(theo);
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/account/edit#team-profile']}><Routes><Route path="/account/edit" element={<TeamProfileSection />} /></Routes></MemoryRouter>);
    const section = await screen.findByRole('region', { name: 'Your Team profile' });
    expect(section).toHaveTextContent('and role (ImagineX Co-Discipline Lead) are set by the Summit team');
    expect(within(section).queryByLabelText('Role')).toBeNull();
    const save = within(section).getByRole('button', { name: 'Save Team profile' });
    expect(save).toBeDisabled();
    await user.clear(within(section).getByLabelText('Bio'));
    await user.type(within(section).getByLabelText('Bio'), 'New bio');
    await user.click(save);
    expect(state.editMine).toHaveBeenCalledWith('New bio', '');
  });
});
