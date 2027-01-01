// Team profiles for admins (/admin/team, Dec 19, 2026). The Team page and the
// discipline pages' Team tabs read these (app repo team_accounts.sql).
//
// Admins edit every field of any profile (name, role title, section, listed
// first, photo, bio, the disciplines and tracks they lead), add people, remove
// them, and link each profile to the person's account. A linked member edits
// their own bio and photo from Edit profile; only admins set the rest, so
// nobody can give themselves a lead title.
import { roleLabelFor } from '../models/roles';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import PageHeader from '../components/PageHeader';
import TeamPhotoInput from '../components/TeamPhotoInput';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Link2, Loader2, Pencil, Plus, Search, UserRound } from '@/components/icons';
import { useRequireRole } from '../hooks/useRequireProfile';
import { TEAM_SECTIONS, type TeamAffiliation, type TeamLinkKey, type TeamSection } from '../models/team';
import { TEAM_TARGETS, affiliationLabel, expandAffiliations, sessionAffiliation, teamSections } from '../models/teamLinks';
import { MOCK_SESSIONS } from '../models/sessions';
import { orderTracksByTime } from '../models/trackOrder';
import { useSummitContent } from '../services/summitContent';
import { USER_DISCIPLINES } from '../models/disciplines';
import { removeOtherPhotos, TEAM_PHOTO_BUCKET } from '../services/auth';
import {
  deleteTeamMember, fetchAdminTeam, findAccounts, linkTeamMember, saveTeamMember, teamTableMissing,
  type AdminTeamMember, type FoundAccount, type TeamAccount,
} from '../services/team';

export const TEAM_NOT_READY = 'Team profiles are not switched on yet. The database update for them needs to run first.';

/**
 * The picker's choices under each discipline, in the site's discipline order:
 * its discipline lead (where there is one), then every track in the catalog
 * by start time, each Part on its own (Dec 19, 2026), so a lead of only
 * Part 2 can be linked to just that.
 */
function linkGroups(): { label: string; keys: TeamAffiliation[] }[] {
  return USER_DISCIPLINES
    .map((d) => ({
      label: d.label,
      keys: [
        ...(Object.keys(TEAM_TARGETS) as TeamLinkKey[])
          .filter((k) => TEAM_TARGETS[k].kind === 'discipline' && TEAM_TARGETS[k].discipline === d.name),
        ...orderTracksByTime(MOCK_SESSIONS.filter((x) => x.track === d.name)).map((x) => sessionAffiliation(x.id)),
      ],
    }))
    .filter((g) => g.keys.length > 0);
}

const linkLabel = (k: TeamAffiliation) => {
  const t = TEAM_TARGETS[k as TeamLinkKey];
  return t?.kind === 'discipline' ? `${t.label} (discipline lead)` : affiliationLabel(k);
};

const accountLine = (a: TeamAccount) => [a.name || 'No name', a.email].filter(Boolean).join(' · ');

export default function TeamProfilesPage() {
  const { ready, redirect } = useRequireRole(['admin']);
  const [members, setMembers] = useState<AdminTeamMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminTeamMember | 'new' | null>(null);
  const [linking, setLinking] = useState<AdminTeamMember | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    fetchAdminTeam()
      .then(setMembers)
      .catch((e) => setError(teamTableMissing(e) ? TEAM_NOT_READY : "Couldn't load the Team."));
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const sections = useMemo(() => teamSections(members ?? []) as { key: TeamSection; title: string; members: AdminTeamMember[] }[], [members]);
  const linkedCount = (members ?? []).filter((m) => m.account).length;

  if (redirect) return <Navigate to={redirect} replace />;
  if (!ready) return <div className="mx-auto max-w-3xl space-y-4 px-6 py-16"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full rounded-2xl" /></div>;

  const link = async (m: AdminTeamMember, account: TeamAccount | null) => {
    setBusy(m.id);
    try {
      const res = await linkTeamMember(m.id, account?.id ?? null);
      if (res === 'account_already_linked') toast.error(`${account?.name || 'That account'} is already linked to another Team profile.`);
      else if (res !== 'ok') toast.error("Couldn't link that. The profile or account may have been removed.");
      else toast(account ? `Linked ${m.name} to ${account.name || account.email}.` : `Unlinked ${m.name}.`);
      setLinking(null);
      load();
    } catch {
      toast.error("Couldn't save that. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppShell>
      <PageHeader label="Organizer" title="Team profiles" />
      <div className="mx-auto max-w-3xl space-y-6">
        <p className="text-sm text-muted-foreground">
          These are the cards on the Team page and on each discipline page's Team tab. Link a profile to the person's account
          so they can change their own bio and photo from Edit profile. Only organizers change names, role titles, sections and
          the disciplines and tracks someone leads.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {members && <p className="text-sm">{linkedCount} of {members.length} profiles are linked to an account.</p>}
          <Button onClick={() => setEditing('new')} disabled={members == null} className="gap-1.5 bg-emerald text-white hover:bg-emerald-deep">
            <Plus className="h-4 w-4" /> Add person
          </Button>
        </div>
        {error ? (
          <div className="space-y-2 text-sm"><p role="alert" className="text-destructive">{error}</p><Button variant="outline" size="sm" onClick={load}>Try again</Button></div>
        ) : members == null ? (
          <Skeleton className="h-32 w-full" />
        ) : sections.map((section) => (
          <section key={section.key} className="space-y-3" aria-labelledby={`admin-team-${section.key}`}>
            <h2 id={`admin-team-${section.key}`} className="font-display text-xl font-semibold">{section.title}</h2>
            {section.members.length === 0 && <p className="text-sm text-muted-foreground">No one yet.</p>}
            {section.members.map((m) => (
              <article key={m.id} className="rounded-2xl border border-border p-4" aria-label={m.name}>
                <div className="flex gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary/60">
                    {m.photo ? <img src={m.photo} alt="" className="h-full w-full object-cover" /> : <UserRound className="h-6 w-6 text-muted-foreground" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{m.name}</h3>
                    {m.role && <p className="text-sm text-emerald">{m.role}</p>}
                    {m.account ? (
                      <p className="mt-1.5 flex items-center gap-2 text-sm"><Link2 className="h-4 w-4 text-muted-foreground" /> Linked to {accountLine(m.account)}</p>
                    ) : m.suggested ? (
                      <p className="mt-1.5 text-sm text-muted-foreground">Not linked. Matching account: {accountLine(m.suggested)}</p>
                    ) : (
                      <p className="mt-1.5 text-sm text-muted-foreground">Not linked to an account yet.</p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <Button variant="ghost" disabled={busy === m.id} onClick={() => setEditing(m)} className="mr-auto gap-1.5">
                    <Pencil className="h-4 w-4" /> Edit profile
                  </Button>
                  {m.account ? (
                    <>
                      <Button variant="outline" disabled={busy === m.id} onClick={() => setLinking(m)}>Change account</Button>
                      <Button variant="outline" disabled={busy === m.id} onClick={() => void link(m, null)}>Unlink</Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" disabled={busy === m.id} onClick={() => setLinking(m)}>
                        {m.suggested ? 'Pick another account' : 'Link account'}
                      </Button>
                      {m.suggested && (
                        <Button disabled={busy === m.id} onClick={() => void link(m, m.suggested)} className="bg-emerald text-white hover:bg-emerald-deep">
                          Link {m.suggested.name || 'account'}
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </article>
            ))}
          </section>
        ))}
      </div>

      {editing && (
        <TeamMemberDialog
          member={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
      {linking && (
        <LinkAccountDialog member={linking} busy={busy === linking.id} onClose={() => setLinking(null)} onLink={(a) => void link(linking, a)} />
      )}
    </AppShell>
  );
}

function TeamMemberDialog({ member, onClose, onSaved }: { member: AdminTeamMember | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(member?.name ?? '');
  const [role, setRole] = useState(member?.role ?? '');
  const [section, setSection] = useState<TeamSection>(member?.section ?? 'ambassadors');
  const [leads, setLeads] = useState(member?.leadsSection === true);
  const [photo, setPhoto] = useState(member?.photo ?? '');
  const [bio, setBio] = useState(member?.bio ?? '');
  useSummitContent();
  // An older track key ("Product Design") ticks every Part it matches; saving keeps the exact Parts ticked.
  const [links, setLinks] = useState<TeamAffiliation[]>(() => expandAffiliations(member?.affiliations ?? []));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // New people's photos wait in a folder named for the moment the dialog opened.
  const [folder] = useState(() => `members/${member?.id ?? `new-${Date.now()}`}`);

  const toggle = (k: TeamAffiliation) => setLinks((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]));

  const save = async () => {
    if (!name.trim()) return void toast.error('Name is required.');
    setSaving(true);
    try {
      const id = await saveTeamMember(member?.id ?? null, {
        name: name.trim(), role: role.trim(), section, leads_section: leads, photo_url: photo, bio: bio.trim(),
        affiliations: [...links, ...(member?.unknownAffiliations ?? [])],
      });
      if (id == null) toast(`${member?.name ?? 'That profile'} was removed meanwhile.`);
      else {
        toast(member ? `Saved ${name.trim()}.` : `Added ${name.trim()} to the Team.`);
        if (member && photo !== (member.photo ?? '')) void removeOtherPhotos(TEAM_PHOTO_BUCKET, folder, photo || null);
      }
      onSaved();
    } catch (e) {
      toast.error(teamTableMissing(e) ? TEAM_NOT_READY : "Couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!member) return;
    setSaving(true);
    try {
      await deleteTeamMember(member.id);
      toast(`Removed ${member.name} from the Team.`);
      onSaved();
    } catch {
      toast.error("Couldn't remove them. Try again.");
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{member ? `Edit ${member.name}` : 'Add someone to the Team'}</DialogTitle>
          <DialogDescription>
            This is their card on the Team page and on the Team tab of each discipline they lead.
            {member?.account && ' They can also change their own bio and photo.'}
          </DialogDescription>
        </DialogHeader>
        {confirmRemove ? (
          <div className="space-y-4">
            <p className="text-sm">Remove {member?.name} from the Team page and the discipline pages? Their account stays as it is.</p>
            <DialogFooter>
              <Button variant="outline" disabled={saving} onClick={() => setConfirmRemove(false)}>Keep them</Button>
              <Button variant="destructive" disabled={saving} onClick={() => void remove()}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Remove
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              <div>
                <Label htmlFor="team-name" className="mb-2 block text-[13px] font-semibold">Full name</Label>
                <Input id="team-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} className="h-12 rounded-xl bg-secondary/40 text-[15px]" />
              </div>
              <div>
                <Label htmlFor="team-role" className="mb-2 block text-[13px] font-semibold">Role</Label>
                <Input id="team-role" value={role} onChange={(e) => setRole(e.target.value)} maxLength={300} placeholder="Genetics Track Lead" className="h-12 rounded-xl bg-secondary/40 text-[15px]" />
              </div>
              <div>
                <Label htmlFor="team-section" className="mb-2 block text-[13px] font-semibold">Section on the Team page</Label>
                <select
                  id="team-section"
                  value={section}
                  onChange={(e) => setSection(e.target.value as TeamSection)}
                  className="h-12 w-full rounded-xl border border-input bg-secondary/40 px-3 text-[15px]"
                >
                  {TEAM_SECTIONS.map((s) => <option key={s.key} value={s.key}>{s.title}</option>)}
                </select>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={leads} onChange={(e) => setLeads(e.target.checked)} className="h-4 w-4 accent-emerald" />
                  List them first in this section (a section lead)
                </label>
              </div>
              <TeamPhotoInput value={photo} onChange={setPhoto} folder={folder} onBusyChange={setUploading} />
              <div>
                <Label htmlFor="team-bio" className="mb-2 block text-[13px] font-semibold">Bio</Label>
                <Textarea id="team-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={6} maxLength={2000} className="rounded-xl bg-secondary/40 text-[15px]" />
                <p className="mt-1.5 text-[12px] text-muted-foreground">Track and discipline names they lead become links.</p>
              </div>
              <fieldset>
                <legend className="mb-1 text-[13px] font-semibold">Disciplines and tracks they lead</legend>
                <p className="mb-2 text-[12px] text-muted-foreground">They show on the Team tab of these disciplines. Leave all empty for event organizers.</p>
                <div className="space-y-3">
                  {linkGroups().map((g) => (
                    <div key={g.label}>
                      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</p>
                      <div className="mt-1 grid gap-1 sm:grid-cols-2">
                        {g.keys.map((k) => (
                          <label key={k} className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={links.includes(k)} onChange={() => toggle(k)} className="h-4 w-4 accent-emerald" />
                            {linkLabel(k)}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </fieldset>
            </div>
            <DialogFooter className="gap-2 sm:justify-between">
              {member ? (
                <Button variant="ghost" disabled={saving} onClick={() => setConfirmRemove(true)} className="text-destructive hover:text-destructive">
                  Remove from Team
                </Button>
              ) : <span />}
              <div className="flex gap-2">
                <Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
                <Button disabled={uploading || saving} onClick={() => void save()} className="bg-emerald text-white hover:bg-emerald-deep">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} {member ? 'Save' : 'Add'}
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function LinkAccountDialog({ member, busy, onClose, onLink }: {
  member: AdminTeamMember;
  busy: boolean;
  onClose: () => void;
  onLink: (account: TeamAccount) => void;
}) {
  const [query, setQuery] = useState(member.name);
  const [results, setResults] = useState<FoundAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults([]); return; }
    let live = true;
    const timer = setTimeout(() => {
      findAccounts(q)
        .then((r) => { if (live) { setResults(r); setError(null); } })
        .catch(() => { if (live) setError("Couldn't search accounts. Try again."); });
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [query]);

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Link {member.name} to an account</DialogTitle>
          <DialogDescription>
            Once linked, they get a notification asking them to check their Team profile, and they can change their own bio
            and photo.
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search accounts by name or email" value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 pl-9" />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <ul className="max-h-72 space-y-2 overflow-y-auto" aria-label="Accounts">
          {results == null ? <Skeleton className="h-12 w-full" /> : results.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {query.trim().length < 2 ? 'Type a name or email.' : 'No accounts match. They may not have signed up yet.'}
            </p>
          ) : results.map((a) => {
            const elsewhere = a.teamId != null && a.teamId !== member.id;
            const current = member.account?.id === a.id;
            return (
              <li key={a.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.name || 'No name'}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{a.email}{a.role ? ` · ${roleLabelFor(a.role)}` : ''}</p>
                  {elsewhere && <p className="text-[12px] text-muted-foreground">Already linked to another Team profile.</p>}
                </div>
                <Button size="sm" disabled={busy || elsewhere || current} onClick={() => onLink(a)}>
                  {current ? 'Linked' : 'Link'}
                </Button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
