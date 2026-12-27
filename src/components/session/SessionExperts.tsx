// Expert cards (Nov 23, 2026; one card everywhere since Dec 19, 2026): photo,
// name, title, company, area of expertise, their About (See more only when it
// is long), every track they serve in as an expert (not on a track page,
// since that is the track), and a LinkedIn icon in the
// corner when they chose to attach it. There is no profile popup: the card
// shows all of their public profile. Used on a track page (SessionExperts),
// discipline pages (verse/DisciplinePeople.tsx) and the Experts page
// (components/ExpertsDirectory.tsx).
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from '@/components/icons';
import { useTheme } from '../../context/ThemeContext';
import { disciplineByName } from '../../models/disciplines';
import { rgba, vibeFor } from '../../models/verseVibes';
import type { ExpertTrack, SessionExpert } from '../../services/sessionRegistration';
import LinkedInIcon from '../LinkedInIcon';
import ReportContent from '../ReportContent';

type Expert = SessionExpert;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function ExpertPhoto({ expert, accent, className }: { expert: Expert; accent: string; className: string }) {
  const [broken, setBroken] = useState(false);
  if (expert.photoUrl && !broken) {
    return <img src={expert.photoUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={`${className} bg-muted object-cover`} />;
  }
  return (
    <span
      aria-hidden
      className={`${className} grid place-items-center font-display font-bold`}
      style={{ background: rgba(accent, 0.16), color: accent }}
    >
      {initials(expert.name)}
    </span>
  );
}

/** The tracks an expert serves in, each a tile with its discipline's icon. */
export function ExpertTracks({ tracks }: { tracks: ExpertTrack[] }) {
  const { theme } = useTheme();
  return (
    <ul className="flex flex-col gap-1.5">
      {tracks.map((t) => {
        const vibe = vibeFor(t.discipline, theme);
        const Icon = vibe.icon;
        const discipline = disciplineByName(t.discipline)?.label;
        return (
          <li key={t.id}>
            <Link
              to={`/sessions/${t.id}`}
              className="group flex items-center gap-2.5 rounded-xl border border-border bg-secondary/40 px-2.5 py-2 transition-colors hover:bg-secondary"
            >
              <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: rgba(vibe.accent, 0.16), color: vibe.accent }}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold leading-snug">{t.title}</span>
                {discipline && <span className="block text-[12px] leading-snug text-muted-foreground">{discipline}</span>}
              </span>
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** The About text: six lines, with See more / See less only when it is cut off. */
function ExpertAbout({ bio, accent }: { bio: string; accent: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => { if (!expanded) setCut(el.scrollHeight > el.clientHeight + 1); };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [bio, expanded]);
  return (
    <div>
      <h3 className="mb-1 text-[13px] font-semibold">About</h3>
      <p ref={ref} className={`whitespace-pre-line text-[14px] leading-relaxed ${expanded ? '' : 'line-clamp-6'}`}>{bio}</p>
      {(cut || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mt-1 text-[13px] font-semibold underline-offset-4 hover:underline"
          style={{ color: accent }}
        >
          {expanded ? 'See less' : 'See more'}
        </button>
      )}
    </div>
  );
}

/** One expert's card, the same on the Experts page, discipline pages and track pages. */
export function ExpertCard({ expert: e, accent, showTracks = true }: {
  expert: Expert;
  accent: string;
  /** Off on a track page: the track they serve in is the page itself. */
  showTracks?: boolean;
}) {
  return (
    <li className="relative flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 text-card-foreground">
      {e.linkedInUrl && (
        <a
          href={e.linkedInUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${e.name} on LinkedIn`}
          title="LinkedIn"
          className="absolute right-2.5 top-2.5 rounded-md p-1 transition-opacity hover:opacity-80"
        >
          <LinkedInIcon size={20} />
        </a>
      )}
      <div className="flex gap-3.5">
        <ExpertPhoto expert={e} accent={accent} className="h-16 w-16 shrink-0 rounded-xl text-lg" />
        <div className={`flex min-w-0 flex-1 flex-col ${e.linkedInUrl ? 'pr-7' : ''}`}>
          <p className="truncate font-semibold leading-snug">{e.name}</p>
          {e.title && <p className="line-clamp-2 text-[13px] leading-snug">{e.title}</p>}
          {e.company && <p className="truncate text-[13px] text-muted-foreground">{e.company}</p>}
          {e.expertise && (
            <p className="mt-1.5 self-start rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: rgba(accent, 0.14), color: accent }}>
              {e.expertise}
            </p>
          )}
        </div>
      </div>
      {e.bio && <ExpertAbout bio={e.bio} accent={accent} />}
      {showTracks && e.tracks.length > 0 && (
        <div>
          <h3 className="mb-1.5 text-[13px] font-semibold">Serving as an expert in</h3>
          <ExpertTracks tracks={e.tracks} />
        </div>
      )}
      <ReportContent title={`Report ${e.name}'s profile`} name={e.name} target={{ kind: 'expert', id: e.id }} ownerId={e.id} />
    </li>
  );
}

/** Under an unverified expert's own card: why nobody else sees it yet. */
export const OWN_CARD_PENDING_NOTE =
  'Only you can see your card. It shows to everyone once a Summit organizer verifies your expert profile.';

export default function SessionExperts({ experts, accent, ownPending = null }: {
  experts: SessionExpert[];
  accent: string;
  /** The signed-in expert's own card while they wait for verification (only they see it). */
  ownPending?: SessionExpert | null;
}) {
  const shown = ownPending && !experts.some((e) => e.id === ownPending.id) ? [...experts, ownPending] : experts;
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="track-experts">
      <h2 id="track-experts" className="mb-3 font-semibold">{shown.length === 1 ? 'Expert' : 'Experts'}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown.map((e) => <ExpertCard key={e.id} expert={e} accent={accent} showTracks={false} />)}
      </ul>
      {ownPending && shown.includes(ownPending) && (
        <p className="mt-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[13px] leading-snug">
          {OWN_CARD_PENDING_NOTE}
        </p>
      )}
    </section>
  );
}
