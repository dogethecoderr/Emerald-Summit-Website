// Email updates: news and reminders the Summit team emails
// (profiles.email_updates; app repo, supabase/one_time_emails.sql). Sign-in
// codes and bug-report copies don't look at it.
import { supabase } from '../lib/supabase';

/** The switch in Profile, for the signed-in account. Throws if it didn't save. */
export async function saveEmailUpdates(userId: string, on: boolean): Promise<void> {
  if (!supabase) throw new Error('Not connected.');
  const { data, error } = await supabase.from('profiles')
    .update({ email_updates: on }).eq('id', userId).select('email_updates').maybeSingle();
  if (error || data?.email_updates !== on) throw new Error(error?.message ?? 'Not saved.');
}

/** From an email's unsubscribe link. Works signed out. */
export async function unsubscribeFromEmail(u: string, t: string): Promise<'done' | 'bad-link' | 'failed'> {
  if (!supabase) return 'failed';
  const { data, error } = await supabase.functions.invoke('email-unsubscribe', { body: { u, t } });
  if (!error) return data?.ok === true ? 'done' : 'failed';
  const status = (error as { context?: { status?: number } }).context?.status;
  return status === 400 ? 'bad-link' : 'failed';
}
