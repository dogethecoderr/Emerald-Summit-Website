// The public pages behind the landing nav's Summit '27 menu, besides Past
// Summits (PAST_SUMMITS_PATH): Keynote, Sponsors & Experts (one page, at the
// address the whole Lineup had until Dec 24, 2026), and Team.
export type LineupId = 'keynote' | 'sponsors' | 'experts' | 'team';

export const LINEUP_PATHS: Record<LineupId, string> = {
  keynote: '/lineup/keynote',
  sponsors: '/lineup',
  experts: '/lineup',
  team: '/lineup/team',
};
