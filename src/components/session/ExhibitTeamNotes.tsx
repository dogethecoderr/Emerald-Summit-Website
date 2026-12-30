// What My Day and the track page say about a team exhibit while someone on
// the team has another track at the same time (models/exhibitTeams.ts).
import { Users } from '@/components/icons';
import { spansLabel, type ExhibitTeam } from '../../models/exhibitTeams';
import { GapNote } from './ExhibitOverlapDialog';

const BOX = 'mt-3 space-y-2 rounded-xl border border-foreground/15 px-3 py-2.5 text-sm';

/** On the exhibit: who on the team is away, and when. Nothing while everyone is there. */
export function WhoIsAway({ team }: { team: ExhibitTeam }) {
  const away = team.members.filter((m) => m.away.length > 0);
  if (away.length === 0) return null;
  return (
    <div role="note" aria-label="Who is away from your exhibit" className={BOX}>
      <p className="flex items-center gap-2 font-semibold"><Users className="h-4 w-4 shrink-0" /> Away from your exhibit</p>
      <ul className="space-y-0.5">
        {away.map((m, i) => <li key={`${m.name}-${i}`}>{m.isMe ? 'You' : m.name}: {spansLabel(m.away)}</li>)}
      </ul>
      {team.gaps.length > 0
        ? <GapNote>As of now, nobody on your team will be at your exhibit from {spansLabel(team.gaps)}. Decide together who can stay: an exhibit left completely unattended will be taken down.</GapNote>
        : <p>Please make sure at least one of you is at your exhibit the whole time. If it's left completely unattended, it will be taken down.</p>}
    </div>
  );
}

/** On the other track: that it takes the viewer away from their team's exhibit. */
export function DuringYourExhibit({ team }: { team: ExhibitTeam }) {
  return (
    <p role="note" className={BOX}>
      This is during "{team.title}", where your team is exhibiting "{team.projectName}". Please make sure a teammate is there while you're away. If your exhibit is left completely unattended, it will be taken down.
    </p>
  );
}
