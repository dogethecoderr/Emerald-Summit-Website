// "Your Team profile" in Edit profile (Dec 19, 2026): for someone an admin
// linked to a Team profile. They change their own bio and photo
// (edit_my_team_profile); their name, role title and the disciplines they lead
// are set by admins on the Team profiles page.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { Loader2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import TeamPhotoInput from './TeamPhotoInput';
import { useAuth } from '../context/AuthContext';
import { dismissTeamNudge, useMyTeamMember } from '../hooks/useMyTeamMember';
import { removeOtherPhotos, TEAM_PHOTO_BUCKET } from '../services/auth';
import { editMyTeamProfile } from '../services/team';
import { SUPPORT_EMAIL } from '../models/roles';

export default function TeamProfileSection() {
  const { profile } = useAuth();
  const { member, reload } = useMyTeamMember();
  const location = useLocation();
  const ref = useRef<HTMLElement>(null);
  const [bio, setBio] = useState('');
  const [photo, setPhoto] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBio(member?.bio ?? '');
    setPhoto(member?.photo ?? '');
  }, [member]);

  // The nudge links to #team-profile.
  useEffect(() => {
    if (member && location.hash === '#team-profile') ref.current?.scrollIntoView?.({ block: 'start' });
  }, [member, location.hash]);

  if (!member || !profile) return null;
  const changed = bio.trim() !== member.bio || photo !== (member.photo ?? '');

  const save = async () => {
    setSaving(true);
    try {
      if (!(await editMyTeamProfile(bio.trim(), photo))) {
        toast('Your account is no longer linked to a Team profile.');
      } else {
        toast('Saved your Team profile.');
        dismissTeamNudge(profile.id);
        void removeOtherPhotos(TEAM_PHOTO_BUCKET, profile.id, photo || null);
      }
      reload();
    } catch {
      toast.error("Couldn't save your Team profile. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section ref={ref} id="team-profile" aria-labelledby="team-profile-title" className="scroll-mt-24 space-y-4 rounded-2xl border border-border/70 bg-card/70 p-5">
      <div>
        <h3 id="team-profile-title" className="font-display text-xl font-semibold">Your Team profile</h3>
        <p className="mt-1 text-[13px] text-muted-foreground">
          This is your card on the Team page{member.affiliations.length ? ' and on the Team tab of the disciplines you lead' : ''}.
          {' '}Your name{member.role ? ` and role (${member.role})` : ' and role'} are set by the Summit team. If something is wrong, email {SUPPORT_EMAIL}.
        </p>
      </div>
      <TeamPhotoInput value={photo} onChange={setPhoto} folder={profile.id} onBusyChange={setUploading} own />
      <div className="space-y-2">
        <Label htmlFor="team-profile-bio">Bio</Label>
        <Textarea id="team-profile-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={6} maxLength={2000} />
        <p className="text-[12px] text-muted-foreground">A few sentences about you and what you are leading at the Summit.</p>
      </div>
      <Button onClick={() => void save()} disabled={!changed || uploading || saving}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />} {saving ? 'Saving…' : 'Save Team profile'}
      </Button>
    </section>
  );
}
