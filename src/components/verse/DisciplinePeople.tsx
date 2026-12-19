// A discipline page's tabs (Dec 19, 2026): Tracks (the page's track list),
// Experts and Team.
//
// Experts: the verified experts serving in at least one of the discipline's
// tracks, from the same public_experts list as the Experts page, with the same
// cards and See more (bio, tracks, Connect on LinkedIn when they attached it).
// Team: the ambassadors, discipline leads and track leads whose Team profile
// (models/team.ts) names the discipline or one of its tracks, discipline leads
// first (teamForDiscipline).
import { useEffect, useMemo, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { TEAM_MEMBERS } from '../../models/team';
import { teamForDiscipline } from '../../models/teamLinks';
import type { VerseVibe } from '../../models/verseVibes';
import { rgba } from '../../models/verseVibes';
import { fetchPublicExperts, type PublicExpert } from '../../services/experts';
import { EXPERTS_ERROR } from '../ExpertsDirectory';
import { ExpertCard, ExpertProfileDialog } from '../session/SessionExperts';
import { TeamMemberCard } from '../TeamDirectory';

export type DisciplineTab = 'tracks' | 'experts' | 'team';

export const DISCIPLINE_TABS: { id: DisciplineTab; label: string }[] = [
  { id: 'tracks', label: 'Tracks' },
  { id: 'experts', label: 'Experts' },
  { id: 'team', label: 'Team' },
];

/** The discipline's experts: null while loading, 'error' if the list failed. */
export function useDisciplineExperts(discipline: string): PublicExpert[] | null | 'error' {
  const [experts, setExperts] = useState<PublicExpert[] | null | 'error'>(null);
  useEffect(() => {
    let live = true;
    setExperts(null);
    fetchPublicExperts()
      .then((list) => { if (live) setExperts(list.filter((e) => e.tracks.some((t) => t.discipline === discipline))); })
      .catch(() => { if (live) setExperts('error'); });
    return () => { live = false; };
  }, [discipline]);
  return experts;
}

export function useDisciplineTeam(discipline: string) {
  return useMemo(() => teamForDiscipline(TEAM_MEMBERS, discipline), [discipline]);
}

/** The Tracks / Experts / Team switch, in the discipline's colors. */
export function DisciplineTabs({ vibe, tab, counts, onChange }: {
  vibe: VerseVibe;
  tab: DisciplineTab;
  counts: Partial<Record<DisciplineTab, number>>;
  onChange: (tab: DisciplineTab) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Discipline"
      className="inline-flex gap-1 rounded-full p-1"
      style={{ background: rgba(vibe.surface, 0.7), border: `1px solid ${rgba(vibe.accent, 0.35)}` }}
    >
      {DISCIPLINE_TABS.map((t) => {
        const active = t.id === tab;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`discipline-tab-${t.id}`}
            aria-selected={active}
            aria-controls={`discipline-panel-${t.id}`}
            onClick={() => onChange(t.id)}
            className="rounded-full px-4 py-1.5 text-[13px] font-bold transition-colors"
            style={active ? { background: vibe.accent, color: vibe.background } : { color: vibe.textDim }}
          >
            {t.label}
            {counts[t.id] != null && <span className="ml-1.5 font-semibold opacity-75">{counts[t.id]}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function DisciplineExperts({ label, vibe, experts }: {
  label: string;
  vibe: VerseVibe;
  experts: PublicExpert[] | null | 'error';
}) {
  const [open, setOpen] = useState<PublicExpert | null>(null);
  if (experts === 'error') return <p role="alert" style={{ color: vibe.textDim }}>{EXPERTS_ERROR}</p>;
  if (experts == null) {
    return (
      <div className="grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="Loading experts">
        {[0, 1].map((i) => <Skeleton key={i} className="h-[112px] rounded-2xl" />)}
      </div>
    );
  }
  if (experts.length === 0) {
    return <p style={{ color: vibe.textDim }}>Experts will show up here as they sign up for {label} tracks. Check back soon.</p>;
  }
  return (
    <div className="space-y-3">
      <p className="text-[15px]" style={{ color: vibe.textDim }}>
        {experts.length === 1 ? '1 expert is' : `${experts.length} experts are`} sharing their time in {label} tracks.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {experts.map((e) => <ExpertCard key={e.id} expert={e} accent={vibe.accent} onSeeMore={() => setOpen(e)} />)}
      </ul>
      <ExpertProfileDialog expert={open} accent={vibe.accent} onClose={() => setOpen(null)} />
    </div>
  );
}

export function DisciplineTeam({ label, vibe, discipline }: { label: string; vibe: VerseVibe; discipline: string }) {
  const team = useDisciplineTeam(discipline);
  if (team.length === 0) {
    return <p style={{ color: vibe.textDim }}>The team leading {label} will show up here soon.</p>;
  }
  return (
    <div className="space-y-3">
      <p className="text-[15px]" style={{ color: vibe.textDim }}>The students leading {label} and its tracks at Emerald Summit ’27.</p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {team.map((m) => <TeamMemberCard key={m.id} member={m} accent={vibe.accent} />)}
      </ul>
    </div>
  );
}
