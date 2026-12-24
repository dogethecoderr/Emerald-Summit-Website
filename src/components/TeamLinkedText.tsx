import { Link, useLocation } from 'react-router-dom';
import type { TeamMention } from '../models/team';
import { LINEUP_PATHS } from '../models/lineup';
import { teamLinkHref, teamTextParts } from '../models/teamLinks';

/**
 * A bio with its track and discipline names as links. A discipline opens its
 * page (public since Dec 19, 2026); a track opens the track itself, Part 1 or
 * Part 2 when the member leads several (see teamTrackDestination).
 */
export default function TeamLinkedText({ text, mentions }: {
  text: string;
  mentions: readonly TeamMention[];
}) {
  const { pathname } = useLocation();
  const inPortal = pathname === '/summit-27/team';
  const teamReturnTo = inPortal ? pathname : LINEUP_PATHS.team;
  return (
    <>
      {teamTextParts(text, mentions).map((part, index) => part.target ? (
        <Link
          key={index}
          to={teamLinkHref(part.target)}
          state={{ teamReturnTo }}
          className="text-emerald underline decoration-emerald/40 underline-offset-2 hover:decoration-emerald focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {part.text}
        </Link>
      ) : part.text)}
    </>
  );
}
