// An expert's choice to attach their LinkedIn to their expert profile, so
// other people joining the Summit can connect with them (Nov 23, 2026; wording
// Dec 19, 2026). Asked when an expert signs up
// to serve in a track (ExpertTrackDialog), and changeable in Edit profile.
// Once they attach it, later tracks skip the question and say it will show
// there too. Admins can change it in Expert verification.
// Saved in profiles.details as linkedin_visible ('yes' or 'no') and
// linkedin_url. The track page's expert cards only get the address when the
// expert chose 'yes' (session_expert_profiles, app repo
// supabase/expert_public_profiles.sql).

export type LinkedInVisible = 'yes' | 'no';

export const LINKEDIN_VISIBLE_KEY = 'linkedin_visible';
export const LINKEDIN_URL_KEY = 'linkedin_url';

/**
 * What an expert is told when they sign up to serve in a track. The public
 * cards list only verified experts (app repo public_experts_verified_only.sql),
 * so an expert still waiting is told when theirs will show.
 */
export function expertTrackNotice(trackTitle: string, verified = true): string {
  if (!verified) {
    return `Your profile will be visible to students on the ${trackTitle} page, its discipline page and our Experts page once a Summit organizer verifies your BeAMentor clearance. Until then, only you can see your card on the track page.`;
  }
  return `Your profile will be visible to students on the ${trackTitle} page, its discipline page and our Experts page, where we recognize all our experts.`;
}

/** expertTrackNotice for the sign-up step, where several tracks are picked at once. */
export function expertTracksNotice(verified = true): string {
  if (!verified) {
    return 'Your profile will be visible to students on the pages of the tracks you pick, their discipline pages and our Experts page once a Summit organizer verifies your BeAMentor clearance.';
  }
  return 'Your profile will be visible to students on the pages of the tracks you pick, their discipline pages and our Experts page, where we recognize all our experts.';
}

/**
 * Where an expert's card (and so their LinkedIn) shows, kept short on purpose:
 * the track pages, the discipline pages' Experts tab, and the Experts page on
 * the public site and inside the app (Summit '27's Experts tab).
 */
export const LINKEDIN_PLACES = 'Your expert profile will be shown in various places throughout the site.';

export const LINKEDIN_CHOICE = {
  heading: 'LinkedIn',
  prompt: 'Do you want your LinkedIn attached to your profile so other people joining the Summit can connect with you?',
  places: LINKEDIN_PLACES,
  yes: 'Yes, attach my LinkedIn',
  no: 'No, leave it off',
  urlLabel: 'Your LinkedIn profile link',
  urlHint: 'linkedin.com/in/your-name',
  chooseError: 'Please choose whether to attach your LinkedIn.',
  urlError: 'Paste your LinkedIn profile link, like linkedin.com/in/your-name.',
} as const;

/** The same question, put to an admin editing an expert (Expert verification). */
export const LINKEDIN_CHOICE_ADMIN = {
  ...LINKEDIN_CHOICE,
  prompt: 'Attach their LinkedIn to their expert profile so other people joining the Summit can connect with them?',
  places: 'Their expert profile will be shown in various places throughout the site.',
  yes: 'Yes, attach their LinkedIn',
  urlLabel: 'Their LinkedIn profile link',
} as const;

/** Shown instead of the question when the expert already attached their LinkedIn. */
export const LINKEDIN_ALREADY_ADDED = {
  heading: 'Your LinkedIn is already on your profile',
  body: 'You added it earlier for others to view, so it will show for this track too.',
  change: 'Change',
} as const;

/** The expert's saved LinkedIn link when they chose to attach it, else null. */
export function attachedLinkedIn(saved: Record<string, unknown> | null | undefined): string | null {
  if (linkedInVisible(saved?.[LINKEDIN_VISIBLE_KEY]) !== 'yes') return null;
  return normalizeLinkedInUrl(String(saved?.[LINKEDIN_URL_KEY] ?? ''));
}

export function linkedInVisible(value: unknown): LinkedInVisible | null {
  return value === 'yes' || value === 'no' ? value : null;
}

/**
 * A LinkedIn profile link written out in full ("https://www.linkedin.com/in/x"),
 * from what someone pasted ("linkedin.com/in/x", "www.linkedin.com/in/x/",
 * with or without https). Null when it isn't a LinkedIn profile or company page.
 */
export function normalizeLinkedInUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== 'linkedin.com' && !host.endsWith('.linkedin.com')) return null;
  const path = url.pathname.replace(/\/+$/, '');
  if (!/^\/(in|pub|company)\/[^/]+/i.test(path)) return null;
  return `https://www.linkedin.com${path}`;
}

/** What's wrong with the expert's LinkedIn answers, or null when they're fine. */
export function linkedInProblem(
  answers: Record<string, string>,
  { mustChoose }: { mustChoose: boolean },
): string | null {
  const visible = linkedInVisible(answers[LINKEDIN_VISIBLE_KEY]);
  if (visible == null) return mustChoose ? LINKEDIN_CHOICE.chooseError : null;
  if (visible === 'yes' && normalizeLinkedInUrl(answers[LINKEDIN_URL_KEY] ?? '') == null) return LINKEDIN_CHOICE.urlError;
  return null;
}

/** The two details keys to save, with the link written out in full. */
export function linkedInAnswers(answers: Record<string, string>): Record<string, string> {
  const visible = linkedInVisible(answers[LINKEDIN_VISIBLE_KEY]);
  const raw = answers[LINKEDIN_URL_KEY] ?? '';
  return {
    [LINKEDIN_VISIBLE_KEY]: visible ?? '',
    [LINKEDIN_URL_KEY]: normalizeLinkedInUrl(raw) ?? raw.trim(),
  };
}
