// Shown when an expert picks "Serve as an expert" on a track (Nov 23, 2026):
// tells them their profile will be visible to students on this track's page,
// its discipline page and the page that recognizes all experts, and asks
// whether to attach their LinkedIn. Once they have attached it, the question
// is replaced by a note that it will show for this track too, with Change to
// ask again (Dec 19, 2026). A "no" is filled in, so a second track is one
// click. Saving the choice and registering is the caller's job.
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import LinkedInIcon from '../LinkedInIcon';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import ExpertLinkedInChoice from '../ExpertLinkedInChoice';
import {
  attachedLinkedIn, expertTrackNotice, LINKEDIN_ALREADY_ADDED, LINKEDIN_PLACES, LINKEDIN_URL_KEY,
  LINKEDIN_VISIBLE_KEY, linkedInProblem,
} from '../../models/expertLinkedIn';

export default function ExpertTrackDialog({
  open,
  trackTitle,
  verified = true,
  saved,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  trackTitle: string;
  /** False while BeAMentor waits for an organizer: the notice says when the card goes public. */
  verified?: boolean;
  /** The expert's saved details, for their last LinkedIn answer. */
  saved: Record<string, unknown> | null | undefined;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (answers: Record<string, string>) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  // Already attached: a note instead of the question, until they press Change.
  const [attached, setAttached] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAttached(attachedLinkedIn(saved));
    setAnswers({
      [LINKEDIN_VISIBLE_KEY]: String(saved?.[LINKEDIN_VISIBLE_KEY] ?? ''),
      [LINKEDIN_URL_KEY]: String(saved?.[LINKEDIN_URL_KEY] ?? ''),
    });
    // Filled only when the dialog opens: `saved` is a new object after every profile
    // re-read (a tab refocus), which used to wipe what was being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const confirm = () => {
    const problem = linkedInProblem(answers, { mustChoose: true });
    if (problem) return setError(problem);
    onConfirm(answers);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !busy) onCancel(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle>Serve as an expert</DialogTitle>
          <DialogDescription className="text-[15px] leading-relaxed text-foreground">
            {expertTrackNotice(trackTitle, verified)}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          {attached ? (
            <div role="status" className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="flex items-center gap-2 text-[15px] font-semibold">
                <LinkedInIcon size={16} /> {LINKEDIN_ALREADY_ADDED.heading}
              </p>
              <p className="mt-1.5 text-[15px] leading-relaxed">{LINKEDIN_ALREADY_ADDED.body}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{LINKEDIN_PLACES}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                <a href={attached} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate text-emerald underline-offset-2 hover:underline">
                  {attached.replace(/^https:\/\/(www\.)?/, '')}
                </a>
                <button type="button" onClick={() => setAttached(null)} className="font-semibold text-foreground underline underline-offset-2">
                  {LINKEDIN_ALREADY_ADDED.change}
                </button>
              </div>
            </div>
          ) : (
            <ExpertLinkedInChoice
              showHeading={false}
              answers={answers}
              onChange={(k, v) => {
                setError(null);
                setAnswers((a) => ({ ...a, [k]: v }));
              }}
            />
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>
            <Button type="submit" disabled={busy} className="bg-emerald text-white hover:bg-emerald-deep">
              {busy ? 'Adding…' : 'Serve in this track'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
