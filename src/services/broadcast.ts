// Notifications an admin sends to everyone, through the `broadcast` Edge
// Function (app repo, supabase/functions/broadcast). It checks that the
// caller is an admin. Every call throws an Error worded for the admin.
import { supabase } from '../lib/supabase';
import { draftBody, recordFrom, type BroadcastDraft, type BroadcastRecord, type BroadcastStatus } from '../models/broadcast';

const MESSAGES: Record<string, string> = {
  admins_only: 'Only organizers can send this.',
  not_signed_in: 'Only organizers can send this.',
  test_account: 'Test accounts can’t send this. Use your own.',
  push_off: 'Push notifications are off for now.',
  bad_subject: 'The subject is missing or too long.',
  bad_html: 'The HTML is missing, too long, or isn’t HTML.',
  bad_push: 'The push title or message is missing or too long.',
  email_not_configured: 'Email isn’t set up on the server.',
};

async function call(body: Record<string, unknown>, fallback: string): Promise<Record<string, unknown>> {
  if (!supabase) throw new Error('This needs the Summit database.');
  const { data, error } = await supabase.functions.invoke('broadcast', { body });
  if (!error && data) return data as Record<string, unknown>;
  // A refusal's reason is in the response the error carries.
  const response = (error as { context?: unknown } | null)?.context;
  const code = response instanceof Response
    ? await response.json().then((b) => String(b?.error ?? ''), () => '')
    : '';
  throw new Error(MESSAGES[code] ?? fallback);
}

const UNCONFIRMED = 'Couldn’t confirm that. Check Sent on the previous page before you try again.';

export async function fetchBroadcastStatus(): Promise<BroadcastStatus> {
  const res = await call({ mode: 'status' }, 'Couldn’t load this page. Try again.');
  return {
    emailCount: Number(res.email_count),
    pushEnabled: res.push_enabled === true,
    pushCount: Number(res.push_count ?? 0),
    bellCount: Number(res.bell_count ?? 0),
    history: ((res.history ?? []) as Record<string, unknown>[]).map(recordFrom),
  };
}

/** One copy to the admin's own address, which is returned. */
export async function sendTestEmail(draft: BroadcastDraft): Promise<string> {
  const res = await call({ mode: 'test', subject: draft.subject, html: draft.html }, 'Couldn’t send the test. Try again.');
  return String(res.sent_to);
}

/** The real send. The same id again never sends twice. */
export async function sendBroadcast(id: string, draft: BroadcastDraft): Promise<BroadcastRecord> {
  const res = await call({ mode: 'send', id, ...draftBody(draft) }, UNCONFIRMED);
  return recordFrom(res.broadcast as Record<string, unknown>);
}

/** Goes on with a send that stopped partway. */
export async function finishBroadcast(id: string): Promise<BroadcastRecord> {
  const res = await call({ mode: 'finish', id }, UNCONFIRMED);
  return recordFrom(res.broadcast as Record<string, unknown>);
}
