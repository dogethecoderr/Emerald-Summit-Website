// Expert cards (Nov 23, 2026): photo, name, title, company and area of
// expertise, with See more opening the whole profile (bio, every track they
// serve in as an expert, and Connect on LinkedIn when they chose to attach it).
// On the Experts page (detailed) the card also shows their About and their
// tracks without opening it (Dec 19, 2026).
// Used on a track page (SessionExperts) and on the Experts page
// (components/ExpertsDirectory.tsx).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChevronRight } from '@/components/icons';
import { useTheme } from '../../context/ThemeContext';
import { disciplineByName } from '../../models/disciplines';
import { rgba, vibeFor } from '../../models/verseVibes';
import type { ExpertTrack, SessionExpert } from '../../services/sessionRegistration';
import LinkedInIcon from '../LinkedInIcon';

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

/** "Senior Robotics Engineer at Acme", or whichever half is there. */
export function expertRole(e: SessionExpert): string | null {
  if (e.title && e.company) return `${e.title} at ${e.company}`;
  return e.title ?? e.company;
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

export function ExpertCard({ expert: e, accent, onSeeMore, detailed = false }: {
  expert: Expert;
  accent: string;
  onSeeMore: () => void;
  /** Also show their About and their tracks (the Experts page). */
  detailed?: boolean;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 text-card-foreground">
      <div className="flex gap-3.5">
        <ExpertPhoto expert={e} accent={accent} className="h-16 w-16 shrink-0 rounded-xl text-lg" />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate font-semibold leading-snug">{e.name}</p>
          {e.title && <p className="line-clamp-2 text-[13px] leading-snug">{e.title}</p>}
          {e.company && <p className="truncate text-[13px] text-muted-foreground">{e.company}</p>}
          {e.expertise && (
            <p className="mt-1.5 self-start rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: rgba(accent, 0.14), color: accent }}>
              {e.expertise}
            </p>
          )}
          {!detailed && (
            <button
              type="button"
              onClick={onSeeMore}
              aria-label={`See more about ${e.name}`}
              className="mt-2 self-start text-[13px] font-semibold underline-offset-4 hover:underline"
              style={{ color: accent }}
            >
              See more
            </button>
          )}
        </div>
      </div>
      {detailed && e.bio && (
        <div>
          <h3 className="mb-1 text-[13px] font-semibold">About</h3>
          <p className="line-clamp-6 whitespace-pre-line text-[14px] leading-relaxed">{e.bio}</p>
        </div>
      )}
      {detailed && e.tracks.length > 0 && (
        <div>
          <h3 className="mb-1.5 text-[13px] font-semibold">Serving as an expert in</h3>
          <ExpertTracks tracks={e.tracks} />
        </div>
      )}
      {detailed && (
        <button
          type="button"
          onClick={onSeeMore}
          aria-label={`See more about ${e.name}`}
          className="mt-auto self-start text-[13px] font-semibold underline-offset-4 hover:underline"
          style={{ color: accent }}
        >
          See more
        </button>
      )}
    </li>
  );
}

export function ExpertProfileDialog({ expert, accent, onClose }: { expert: Expert | null; accent: string; onClose: () => void }) {
  const role = expert ? expertRole(expert) : null;
  return (
    <Dialog open={expert != null} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md sm:rounded-2xl">
        {expert && (
          <>
            <DialogHeader className="items-center text-center sm:text-center">
              <ExpertPhoto expert={expert} accent={accent} className="h-28 w-28 rounded-2xl text-3xl" />
              <DialogTitle className="mt-3 font-display text-2xl">{expert.name}</DialogTitle>
              <DialogDescription className="text-[15px]">{role ?? 'Expert'}</DialogDescription>
              {expert.expertise && (
                <p className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold" style={{ background: rgba(accent, 0.14), color: accent }}>
                  {expert.expertise}
                </p>
              )}
            </DialogHeader>
            {expert.bio && (
              <div>
                <h3 className="mb-1.5 text-sm font-semibold">About</h3>
                <p className="whitespace-pre-line text-[15px] leading-relaxed">{expert.bio}</p>
              </div>
            )}
            {expert.tracks && expert.tracks.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-sm font-semibold">Serving as an expert in</h3>
                <ExpertTracks tracks={expert.tracks} />
              </div>
            )}
            {expert.linkedInUrl && (
              <Button asChild variant="outline" className="w-full">
                <a href={expert.linkedInUrl} target="_blank" rel="noopener noreferrer">
                  <LinkedInIcon size={18} /> Connect on LinkedIn
                </a>
              </Button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Under an unverified expert's own card: why nobody else sees it yet. */
export const OWN_CARD_PENDING_NOTE =
  'Only you can see your card. It shows to everyone once a Summit organizer verifies your BeAMentor clearance.';

export default function SessionExperts({ experts, accent, ownPending = null }: {
  experts: SessionExpert[];
  accent: string;
  /** The signed-in expert's own card while they wait for verification (only they see it). */
  ownPending?: SessionExpert | null;
}) {
  const [open, setOpen] = useState<SessionExpert | null>(null);
  const shown = ownPending && !experts.some((e) => e.id === ownPending.id) ? [...experts, ownPending] : experts;
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="track-experts">
      <h2 id="track-experts" className="mb-3 font-semibold">{shown.length === 1 ? 'Expert' : 'Experts'}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown.map((e) => <ExpertCard key={e.id} expert={e} accent={accent} onSeeMore={() => setOpen(e)} />)}
      </ul>
      {ownPending && shown.includes(ownPending) && (
        <p className="mt-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[13px] leading-snug">
          {OWN_CARD_PENDING_NOTE}
        </p>
      )}
      <ExpertProfileDialog expert={open} accent={accent} onClose={() => setOpen(null)} />
    </section>
  );
}
