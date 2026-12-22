// The full name Google or LinkedIn sent at sign-in, or '' when there is none:
// an emailed code carries no name. Fills in the sign-up name question. The app
// does the same in SupabaseAuthService.signInName.
import type { User } from '@supabase/supabase-js';

type NameSource = Record<string, unknown> | null | undefined;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Google sends full_name and name; LinkedIn name, or given_name and family_name. */
function nameFrom(m: NameSource): string {
  if (!m) return '';
  return str(m.full_name) || str(m.name) || [str(m.given_name), str(m.family_name)].filter(Boolean).join(' ');
}

/**
 * The account's own metadata first, else any sign-in connected to it: someone
 * who first used an emailed code and later connected Google or LinkedIn may
 * have the name only there.
 */
export function signInName(user: Pick<User, 'user_metadata' | 'identities'> | null | undefined): string {
  const sources: NameSource[] = [user?.user_metadata, ...(user?.identities ?? []).map((i) => i.identity_data)];
  for (const m of sources) {
    const name = nameFrom(m);
    if (name) return name;
  }
  return '';
}
