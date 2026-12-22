// Organizers change a discipline's description (the line under its name on
// the discipline page and its Explore card), as the app's discipline editor
// does. Writes disciplines.tagline; RLS lets only admins update it.
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from '@/components/icons';
import { updateDisciplineTagline } from '../../services/summitContent';

export default function DisciplineDescriptionDialog({
  open,
  disciplineId,
  disciplineLabel,
  description,
  onClose,
}: {
  open: boolean;
  disciplineId: string;
  disciplineLabel: string;
  description: string;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {open && (
        <DescriptionForm
          disciplineId={disciplineId}
          disciplineLabel={disciplineLabel}
          description={description}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}

function DescriptionForm({
  disciplineId,
  disciplineLabel,
  description,
  onClose,
}: {
  disciplineId: string;
  disciplineLabel: string;
  description: string;
  onClose: () => void;
}) {
  const [text, setText] = useState(description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await updateDisciplineTagline(disciplineId, text);
      toast.success('Description updated');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the description.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>Edit {disciplineLabel}</DialogTitle></DialogHeader>
      <form onSubmit={(e) => void submit(e)} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="discipline-description">Description</Label>
          <Textarea id="discipline-description" rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
          <p className="text-xs text-muted-foreground">Shown under the discipline's name here and on its Disciplines card.</p>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
