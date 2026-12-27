// Report on expert cards, Team cards and a participant's own team project, the
// same as the app's report_content_sheet.dart. The report goes to the Summit
// team as a ticket (services/bugReports.ts). It needs an account, so signed-out
// visitors don't see it, and nobody sees it on their own expert card.
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Flag } from '@/components/icons';
import { useAuth } from '../context/AuthContext';
import { CONTENT_REPORTS } from '../models/privacy';
import type { TeamMember } from '../models/registration';
import {
  CONTENT_REPORT_REASONS, MAX_CONTENT_REPORT_DETAILS, reportErrorMessage, submitContentReport,
  type ContentReportReason, type ReportTarget,
} from '../services/bugReports';

interface Props {
  /** The popup's heading. */
  title: string;
  target: ReportTarget;
  label?: string;
  /** Whose card this is, for screen readers. */
  name?: string;
  /** Whose profile it is, when that is an account's id. */
  ownerId?: string;
  /** A team project: its name and everyone on it, to pick from. */
  project?: { name: string; members: TeamMember[] };
}

export default function ReportContent(props: Props) {
  return CONTENT_REPORTS ? <ReportButton {...props} /> : null;
}

function ReportButton({ label = 'Report', name, ownerId, ...rest }: Props) {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const me = session?.user.id;
  if (!me || ownerId === me) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={name ? `${label} ${name}` : undefined}
        className="ml-auto mt-auto flex w-fit items-center gap-1.5 rounded-md py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <Flag className="h-4 w-4" aria-hidden /> {label}
      </button>
      {open && <ReportDialog {...rest} me={me} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReportDialog({ title, target, project, me, onClose }: Pick<Props, 'title' | 'target' | 'project'> & { me: string; onClose: () => void }) {
  const id = useId();
  const [person, setPerson] = useState('');
  const [reason, setReason] = useState<ContentReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [ticketNo, setTicketNo] = useState<number | null>(null);

  const send = async () => {
    if (!reason) return setProblem('Please pick a reason.');
    if (reason === 'other' && !details.trim()) return setProblem('Please tell us what is wrong.');
    setProblem(null);
    setSending(true);
    try {
      setTicketNo(await submitContentReport({ target, reason, details, personId: person || null }));
    } catch (error) {
      setProblem(reportErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const choice = (group: string, value: string, checked: boolean, onChange: () => void, text: string) => (
    <label key={value} className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
      <input
        type="radio"
        name={`${id}-${group}`}
        checked={checked}
        disabled={sending}
        onChange={onChange}
        className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-emerald"
      />
      <span className="min-w-0 break-words">{text}</span>
    </label>
  );

  return (
    <Dialog open onOpenChange={(next) => { if (!next && !sending) onClose(); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        {ticketNo != null ? (
          <>
            <DialogHeader>
              <DialogTitle>Report sent</DialogTitle>
              <DialogDescription>Thank you. Summit organizers will look at it. Your ticket is Report #{ticketNo}.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" onClick={onClose} className="bg-emerald text-white hover:bg-emerald-deep">Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>
                Your report goes to the Summit organizers with your name. The person you report isn't told.
              </DialogDescription>
            </DialogHeader>
            {project && (
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-semibold">What are you reporting?</legend>
                {choice('person', '', person === '', () => setPerson(''), project.name.trim() ? `The project, "${project.name}"` : 'The project')}
                {project.members.filter((m) => m.id && m.id !== me).map((m) => choice('person', m.id, person === m.id, () => setPerson(m.id), m.name))}
              </fieldset>
            )}
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-semibold">What is wrong?</legend>
              {CONTENT_REPORT_REASONS.map((r) => choice('reason', r.code, reason === r.code, () => { setReason(r.code); setProblem(null); }, r.label))}
            </fieldset>
            <div>
              <Label htmlFor={`${id}-details`} className="mb-2 block text-sm font-semibold">
                {reason === 'other' ? 'Tell us more' : 'Tell us more (optional)'}
              </Label>
              <Textarea
                id={`${id}-details`}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                disabled={sending}
                maxLength={MAX_CONTENT_REPORT_DETAILS}
                rows={3}
              />
            </div>
            {problem && <p role="alert" className="text-sm font-medium text-red-500">{problem}</p>}
            <p className="text-[13px] text-muted-foreground">If someone is in danger, call 911 first.</p>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={sending}>Cancel</Button>
              <Button type="button" onClick={() => void send()} disabled={sending} className="bg-emerald text-white hover:bg-emerald-deep">
                {sending ? 'Sending…' : 'Send report'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
