// A Team profile's headshot (admin Team profiles page and a member's own Team
// profile). Uploads straight away to the team_photos bucket
// (services/auth.ts uploadTeamPhoto); the page saves the returned URL.
import { useRef, useState } from 'react';
import { Loader2, UploadCloud, UserRound } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { expertPhotoProblem, uploadTeamPhoto } from '../services/auth';

export default function TeamPhotoInput({ value, onChange, folder, onBusyChange, own = false }: {
  value: string;
  onChange: (url: string) => void;
  /** team_photos folder: the member's user id, or members/<team id> for an admin's upload. */
  folder: string;
  onBusyChange?: (busy: boolean) => void;
  /** The member's own photo ("Your photo") rather than an admin's view ("Their photo"). */
  own?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const problem = expertPhotoProblem(file);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    onBusyChange?.(true);
    try {
      onChange(await uploadTeamPhoto(file, folder));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't upload that photo. Try again.");
    } finally {
      setBusy(false);
      onBusyChange?.(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div>
      <p className="mb-2 block text-[13px] font-semibold">Photo</p>
      <div className="flex items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary/60">
          {busy
            ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            : value
            ? <img src={value} alt={own ? 'Your photo' : 'Their photo'} className="h-full w-full object-cover" />
            : <UserRound className="h-8 w-8 text-muted-foreground" />}
        </div>
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()} className="gap-1.5">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
              {busy ? 'Uploading…' : value ? 'Change photo' : 'Upload photo'}
            </Button>
            {value && !busy && <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>Remove</Button>}
          </div>
          <p className="text-[12px] text-muted-foreground">A headshot for the Team page. Any photo works; large ones are made smaller.</p>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        aria-label="Upload photo"
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {error && <p role="alert" className="mt-1.5 text-[12px] text-destructive">{error}</p>}
    </div>
  );
}
