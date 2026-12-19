// Edit tracks in Expert verification (Dec 19, 2026): an admin ticks the
// tracks an expert serves in and saves them all at once, so moving an expert
// from one track to another is one save (admin_set_expert_tracks, app repo
// expert_tracks_admin.sql). It works while registration is closed and before
// the expert is verified; the database still refuses a full track, a track
// they manage and, while time conflicts are on, two tracks at the same time.
// The expert gets one notice listing what changed.
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from '@/components/icons';
import ExpertTrackPicker from './ExpertTrackPicker';
import { MOCK_SESSIONS } from '../models/sessions';
import { expertTracksProblem, expertTracksSavedMessage, trackChanges } from '../models/expertTracks';
import { setExpertTracks } from '../services/organizer';
import { useSiteSwitches } from '../services/siteSwitches';
import { useSummitContent } from '../services/summitContent';

export default function ExpertTracksDialog({
  userId,
  name,
  trackIds,
  onClose,
  onSaved,
}: {
  userId: string;
  name: string;
  trackIds: string[];
  onClose: () => void;
  onSaved: (trackIds: string[]) => void;
}) {
  useSummitContent();
  const switches = useSiteSwitches();
  const [picked, setPicked] = useState<Set<string>>(() => new Set(trackIds));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { added, removed } = trackChanges(trackIds, [...picked]);
  const changed = added.length > 0 || removed.length > 0;

  const save = async () => {
    setProblem(null);
    setSaving(true);
    try {
      const next = [...picked];
      const result = await setExpertTracks(userId, next);
      const refused = expertTracksProblem(result, name);
      if (refused) {
        setProblem(refused);
        if (result.outcome === 'not_expert') onClose();
        return;
      }
      if (result.outcome === 'saved') toast(expertTracksSavedMessage(result.added, result.removed, name));
      onSaved(next);
    } catch (e) {
      // Before expert_tracks_admin.sql runs, the function is not there.
      const message = e instanceof Error ? e.message : '';
      setProblem(/admin_set_expert_tracks/.test(message)
        ? 'Editing tracks is not switched on yet. The database update for it needs to run first.'
        : "Couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tracks for {name}</DialogTitle>
          <DialogDescription>
            Tick the tracks {name} serves in as an expert. To move them, untick one track and tick another.
            They get a notification listing what changed.
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-6 min-h-0 flex-1 overflow-y-auto px-6">
          <ExpertTrackPicker
            compact
            sessions={MOCK_SESSIONS}
            picked={picked}
            onChange={(next) => { setPicked(next); setProblem(null); }}
            conflictsOn={switches.scheduleConflictsOn}
            showTimes
            held={new Set(trackIds)}
          />
        </div>
        {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
        <DialogFooter className="items-center gap-2 sm:gap-2">
          <p className="mr-auto text-[13px] text-muted-foreground" aria-live="polite">
            {picked.size === 1 ? '1 track' : `${picked.size} tracks`}
          </p>
          <Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button disabled={!changed || saving} onClick={() => void save()} className="bg-emerald text-white hover:bg-emerald-deep">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
