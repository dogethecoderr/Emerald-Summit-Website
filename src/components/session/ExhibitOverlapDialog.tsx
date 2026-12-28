// The warning before someone exhibiting as a team adds a track at the same
// time (models/exhibitTeams.ts). It is the only time conflict a person can
// override, so it says what they have to sort out with their team first.
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertTriangle } from '@/components/icons';
import type { AwayWarning } from '../../models/exhibitTeams';

export default function ExhibitOverlapDialog({ warnings, busy, onConfirm, onCancel }: {
  /** One per exhibit it overlaps; null while closed. */
  warnings: AwayWarning[] | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={warnings != null} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>You'll be away from your exhibit</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-3 text-sm">
              {warnings?.map((w) => (
                <div key={w.overlap} className="space-y-3">
                  <p>{w.overlap}</p>
                  <p className="font-medium text-foreground">{w.ask}</p>
                  {w.gap && <GapNote>{w.gap}</GapNote>}
                  {w.told && <p className="font-medium text-foreground">{w.told}</p>}
                </div>
              ))}
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onCancel}>Go back</Button>
          <Button disabled={busy} onClick={onConfirm} className="bg-emerald text-white hover:bg-emerald-deep">Add it anyway</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A time with nobody at the exhibit. */
export function GapNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2 rounded-xl border border-amber-500/50 bg-amber-100 px-3 py-2 text-left text-sm font-medium text-amber-950 dark:bg-amber-950 dark:text-amber-100">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{children}</span>
    </p>
  );
}
