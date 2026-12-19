import type { ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TeamProfilesPage, { TEAM_NOT_READY } from '../TeamProfilesPage';
import TeamProfileNudge, { TEAM_NUDGE } from '../../components/TeamProfileNudge';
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
    await user.click(within(dialog).getByRole('checkbox', { name: 'Health Sciences' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith('yusuf-othman', {
      name: 'Yusuf Othman', role: 'BioSphere Discipline Lead', section: 'organizers', leads_section: true,
      photo_url: '', bio: 'Hi', affiliations: ['biosphere', 'future-track'],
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
  const theo = { id: 'theo-chourey', name: 'Theo Chourey', role: 'ImagineX Co-Discipline Lead', section: 'ambassadors' as const, bio: 'Old bio', affiliations: ['imaginex' as const], mentions: [] };

  test('sees the nudge until they dismiss it; nobody unlinked sees it', async () => {
    const { unmount } = render(<MemoryRouter><TeamProfileNudge /></MemoryRouter>);
    await waitFor(() => expect(state.mine).toHaveBeenCalled());
    expect(screen.queryByText(TEAM_NUDGE)).toBeNull();
    unmount();

    state.profile = { id: 'user-2', name: 'Theo Chourey', role: 'volunteer' };
    state.mine.mockResolvedValue(theo);
    const user = userEvent.setup();
    render(<MemoryRouter><TeamProfileNudge /></MemoryRouter>);
    expect(await screen.findByText(TEAM_NUDGE)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Check your Team profile' })).toHaveAttribute('href', '/account/edit#team-profile');
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(TEAM_NUDGE)).toBeNull();
    expect(localStorage.getItem('team-profile-nudge-dismissed:user-2')).toBe('1');
  });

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
    expect(localStorage.getItem('team-profile-nudge-dismissed:user-3')).toBe('1');
  });
});
