import { useMemo } from 'react';
import { TEAM_MEMBERS, type TeamMember } from '../models/team';
import { mainDiscipline, teamMentions, teamSections } from '../models/teamLinks';
import { useSummitContent } from '../services/summitContent';
import { useTeamMembers } from '../services/team';
import { vibeFor } from '../models/verseVibes';
import { useTheme } from '../context/ThemeContext';
import ReportContent from './ReportContent';
import TeamLinkedText from './TeamLinkedText';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { cn } from '@/lib/utils';

export const TEAM_INTRO = 'Meet the students and organizers behind Emerald Summit ’27.';

/** Shared profiles for the public Team section and the signed-in Team tab, from the database once loaded (services/team.ts). */
/** `preview`: the landing page's picture of it, four cards across (one on phones, two on small tablets) with bios cut to three lines, so more fits above the fade. */
export default function TeamDirectory({ preview = false }: { preview?: boolean }) {
  const { theme } = useTheme();
  const members = useTeamMembers();
  const sections = useMemo(() => teamSections(members), [members]);
  // Each discipline's own accent (the deeper light-theme one on light cards); organizers get the Summit's emerald.
  const accent = (discipline: string | null) => vibeFor(discipline, theme).accent;
  // Roles are plain text; track and discipline links live in the bios only.
  return (
    <div className="space-y-10">
      <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{TEAM_INTRO}</p>
      {sections.map((section) => (
        <section key={section.key} className="space-y-4" aria-labelledby={`team-${section.key}`}>
          <h3 id={`team-${section.key}`} className="font-display text-2xl font-semibold">{section.title}</h3>
          {section.members.length ? (
            <ul
              className={cn(
                preview ? 'grid gap-4 sm:grid-cols-2 md:grid-cols-4' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3',
                // The EAF Team's last row is centred, so the two principals sit in the middle.
                !preview && section.key === 'eaf' && 'xl:flex xl:flex-wrap xl:justify-center xl:[&>li]:w-[calc((100%-2rem)/3)]',
              )}
              aria-label={section.title}>
              {section.members.map((member) => (
                <TeamMemberCard key={member.id} member={member} accent={accent(mainDiscipline(member))} preview={preview} />
              ))}
            </ul>
          ) : (
            <p className="text-[15px] text-muted-foreground">Coming soon.</p>
          )}
        </section>
      ))}
    </div>
  );
}

/** One Team profile: photo (or a silhouette), name, role in the discipline's accent, and bio. Also on a discipline page's Team tab. */
export function TeamMemberCard({ member, accent, preview = false }: { member: TeamMember; accent: string; preview?: boolean }) {
  // Exact tracks are named from the catalog, which may load after the Team: work the links out again once it does.
  const catalog = useSummitContent();
  const mentions = useMemo(() => teamMentions(member.id, member.affiliations, TEAM_MEMBERS), [member, catalog]);
  return (
    <li className="min-w-0">
      <article className="h-full space-y-4 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            {member.photo && <AvatarImage src={member.photo} alt={member.name} className="object-cover" />}
            {/* Also shown while a photo loads or if it fails. */}
            <AvatarFallback aria-label="No photo yet">
              <svg viewBox="0 0 64 64" className="h-full w-full text-muted-foreground/40" aria-hidden="true">
                <circle cx="32" cy="24" r="11" fill="currentColor" />
                <path d="M10 60c0-12 10-20 22-20s22 8 22 20z" fill="currentColor" />
              </svg>
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-2">
            <h4 className="break-words font-display text-xl font-semibold leading-snug">{member.name}</h4>
            <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-emerald" style={{ color: accent }}>
              {member.role}
            </p>
          </div>
        </div>
        <p className={cn('break-words text-[15px] leading-relaxed text-muted-foreground', preview && 'line-clamp-3')}>
          <TeamLinkedText text={member.bio} mentions={mentions} />
        </p>
        {!preview && <ReportContent title={`Report ${member.name}'s profile`} name={member.name} target={{ kind: 'team_member', id: member.id }} />}
      </article>
    </li>
  );
}
