// Pick your tracks, discipline first (Dec 20, 2026; the app's
// pick_tracks_screen.dart looks the same). The expert's discipline opens in
// its own colors with its 3D world in a header card, its tracks as cards with
// a check, and the other disciplines' tracks one click away. When their
// answers point to no single discipline, it asks which fits them first
// (DisciplineChoices). The rules for full and same-time tracks are
// trackBlock's, shared with the admins' ExpertTrackPicker. PickTracksPage uses
// it for every other role, where a ticked track also has a Participate or
// Spectate switch (rules.joinOf). Details on a card opens the track's
// description inside it, one track at a time (Dec 22, 2026).
import { useId, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { ArrowLeftRight, CheckCircle2, ChevronDown, Eye, Lock, User } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { DisciplineInfo } from '../models/disciplines';
import { trackBlock, trackGroups, trackTimeLabel } from '../models/expertTracks';
import type { JoinType, TrackJoin } from '../models/pickTracks';
import type { Session } from '../models/sessions';
import { rgba, vibeFor, type VerseVibe } from '../models/verseVibes';
import { TBD } from '../services/siteSwitches';
import { useTheme } from '../context/ThemeContext';
import DisciplineWorld from './verse/DisciplineWorld';

// Where the world sits: the right of the header card, the corner of a choice card.
const HERO_WORLD = { fx: 0.76, fy: 0.5, fill: 0.86 };
const CARD_WORLD = { fx: 0.84, fy: 0.42, fill: 0.62 };

interface TrackRules {
  all: Session[];
  picked: Set<string>;
  busy?: Set<string>;
  held?: Set<string>;
  conflictsOn: boolean;
  showTimes: boolean;
  /** Tracks already on their day, which this page leaves alone. */
  onDay?: Set<string>;
  /** How a ticked track is joined, for roles that choose. Shows the switch. */
  joinOf?: (id: string) => TrackJoin | undefined;
  onJoin?: (id: string, type: JoinType) => void;
}

/** The discipline the page is open in: its world moving behind its name, tagline and why it was picked. */
export function DisciplineHero({
  discipline, why, onChange, eyebrow = 'Your discipline', changeLabel = 'Not your discipline? Choose another',
}: {
  discipline: DisciplineInfo;
  why: string | null;
  onChange: () => void;
  eyebrow?: string;
  changeLabel?: string;
}) {
  const { theme } = useTheme();
  const vibe = vibeFor(discipline.name, theme);
  return (
    <div>
      <div
        className="relative flex flex-col justify-end overflow-hidden rounded-[24px] px-6 pb-6 pt-[104px] md:min-h-[260px] md:p-8"
        style={{
          background: vibe.background,
          color: vibe.text,
          boxShadow: `0 18px 44px -18px ${rgba(vibe.accent, 0.35)}`,
        }}
      >
        {/* On a narrow card the world keeps to a strip across the top, with the name and tagline below it, never over it. */}
        <div aria-hidden className="absolute inset-x-0 top-0 h-[148px] md:bottom-0 md:h-auto">
          <DisciplineWorld discipline={discipline.name} vibe={vibe} theme={theme} targets={HERO_WORLD} className="absolute inset-0" />
          <span
            className="pointer-events-none absolute inset-0 md:hidden"
            style={{ background: `linear-gradient(180deg, ${rgba(vibe.background, 0)} 78%, ${vibe.background} 100%)` }}
          />
          <span
            className="pointer-events-none absolute inset-0 hidden md:block"
            style={{ background: `linear-gradient(90deg, ${rgba(vibe.background, 0.95)} 0%, ${rgba(vibe.background, 0.6)} 52%, ${rgba(vibe.background, 0)} 100%)` }}
          />
        </div>
        {/* The outline goes over the world, so it stays whole. */}
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[24px]" style={{ boxShadow: `inset 0 0 0 1px ${rgba(vibe.accent, 0.3)}` }} />
        <span
          className="relative w-fit rounded-full px-3 py-1 text-xs font-bold"
          style={{ color: vibe.accent, background: rgba(vibe.accent, 0.16), boxShadow: `inset 0 0 0 1px ${rgba(vibe.accent, 0.4)}` }}
        >
          {eyebrow}
        </span>
        <h2 className="relative mt-3 font-display text-4xl font-extrabold tracking-tight md:text-5xl">{discipline.label}</h2>
        {discipline.description && (
          <p className="relative mt-1.5 text-[15px] leading-snug md:max-w-[21rem]" style={{ color: vibe.textDim }}>{discipline.description}</p>
        )}
        {why && (
          <p className="relative mt-3 flex items-start gap-1.5 text-[13px] md:max-w-[21rem]" style={{ color: vibe.accent2 }}>
            <CheckCircle2 className="mt-px h-4 w-4 shrink-0" /> {why}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onChange}
        className="mt-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeftRight className="h-4 w-4" /> {changeLabel}
      </button>
    </div>
  );
}

/** "Which discipline fits you best?": each discipline as a card in its colors and world. */
export function DisciplineChoices({
  title = 'Which discipline fits you best?', disciplines, fits, current, pickedIn, onChoose, onBack,
}: {
  title?: string;
  disciplines: DisciplineInfo[];
  /** Disciplines the expert's answers fit (several, so it asks), listed first. */
  fits: string[];
  current: DisciplineInfo | null;
  pickedIn: (name: string) => number;
  onChoose: (name: string) => void;
  onBack?: () => void;
}) {
  const { theme } = useTheme();
  const ordered = [...disciplines.filter((d) => fits.includes(d.name)), ...disciplines.filter((d) => !fits.includes(d.name))];
  return (
    <section className="space-y-5" aria-labelledby="discipline-choice">
      <h2 id="discipline-choice" className="font-display text-2xl font-bold tracking-tight">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ordered.map((d, i) => {
          const vibe = vibeFor(d.name, theme);
          const fit = fits.includes(d.name);
          const tags = [fit && 'Fits your profile', current?.name === d.name && 'Current', pickedIn(d.name) > 0 && `${pickedIn(d.name)} picked`]
            .filter(Boolean) as string[];
          return (
            <li key={d.name}>
              <button
                type="button"
                onClick={() => onChoose(d.name)}
                className="group relative flex h-full min-h-[150px] w-full flex-col justify-end overflow-hidden rounded-[20px] p-4 text-left outline-none transition-transform duration-200 ease-brand-out hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={{
                  background: vibe.background,
                  color: vibe.text,
                  ['--tw-ring-color' as string]: vibe.accent,
                  boxShadow: `inset 0 0 0 ${fit || current?.name === d.name ? 1.5 : 1}px ${rgba(vibe.accent, fit || current?.name === d.name ? 0.75 : 0.28)}`,
                }}
              >
                <DisciplineWorld discipline={d.name} vibe={vibe} theme={theme} targets={CARD_WORLD} delay={i * 70} className="absolute inset-0" />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{ background: `linear-gradient(180deg, ${rgba(vibe.background, 0)} 20%, ${rgba(vibe.background, 0.92)} 75%)` }}
                />
                <span className="relative font-display text-xl font-extrabold tracking-tight">{d.label}</span>
                {d.description && (
                  <span className="relative mt-0.5 line-clamp-2 text-[13px] leading-snug" style={{ color: vibe.textDim }}>{d.description}</span>
                )}
                {tags.length > 0 && (
                  <span className="relative mt-2 flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <span key={t} className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ color: vibe.accent, background: rgba(vibe.accent, 0.18) }}>
                        {t}
                      </span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {onBack && current && (
        <button type="button" onClick={onBack} className="text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Back to {current.label}
        </button>
      )}
    </section>
  );
}

/** One discipline's tracks as cards in its colors, earliest first. */
interface TrackCardsProps {
  discipline: DisciplineInfo;
  rules: TrackRules;
  onToggle: (id: string, on: boolean) => void;
  /** The track whose description is showing. */
  detailsOf: string | null;
  onDetails: (id: string | null) => void;
}

function TrackCards({ discipline, rules, onToggle, detailsOf, onDetails }: TrackCardsProps) {
  const { theme } = useTheme();
  const vibe = vibeFor(discipline.name, theme);
  const tracks = trackGroups(rules.all).find((g) => g.discipline.name === discipline.name)?.tracks ?? [];
  if (tracks.length === 0) return <p className="py-3 text-sm text-muted-foreground">No tracks in {discipline.label} yet.</p>;
  return (
    // Side by side, cards match in height, except while one is open: the card next to it stays its own size.
    <ul className={cn('grid gap-2.5 sm:grid-cols-2', tracks.some((s) => s.id === detailsOf) && 'items-start')}>
      {tracks.map((s) => (
        <li key={s.id}>
          <TrackCard
            session={s}
            vibe={vibe}
            rules={rules}
            onToggle={onToggle}
            showDetails={detailsOf === s.id}
            onDetails={(show) => onDetails(show ? s.id : null)}
          />
        </li>
      ))}
    </ul>
  );
}

/** The title's label covers the card, so a click anywhere but Details, the description and the switch ticks it. */
function TrackCard({ session: s, vibe, rules, onToggle, showDetails, onDetails }: {
  session: Session;
  vibe: VerseVibe;
  rules: TrackRules;
  onToggle: (id: string, on: boolean) => void;
  showDetails: boolean;
  onDetails: (show: boolean) => void;
}) {
  const id = useId();
  const about = (s.description ?? '').trim();
  const checked = rules.picked.has(s.id);
  const block = rules.onDay?.has(s.id) ? 'Already on your day' : trackBlock(s, rules);
  const join = checked ? rules.joinOf?.(s.id) : undefined;
  const label = rules.showTimes ? trackTimeLabel(s) : null;
  const [start, end] = label ? label.split(' – ') : [null, null];
  const [startTime, startPeriod] = start ? start.split(' ') : [TBD, ''];
  return (
    <div
      className={cn('relative h-full rounded-2xl transition-[background-color,box-shadow] duration-200', block && !showDetails && 'opacity-55')}
      style={{
        background: checked ? `linear-gradient(0deg, ${rgba(vibe.accent, 0.14)}, ${rgba(vibe.accent, 0.14)}), ${vibe.surface}` : vibe.surface,
        color: vibe.text,
        boxShadow: `inset 0 0 0 ${checked ? 1.5 : 1}px ${checked ? vibe.accent : rgba(vibe.accent, block ? 0.1 : 0.22)}`,
      }}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="w-14 shrink-0">
          <span className="block font-display text-lg font-extrabold leading-tight" style={{ color: checked ? vibe.accent : vibe.text }}>{startTime}</span>
          {startPeriod && <span className="block text-[11px]" style={{ color: vibe.textDim }}>{startPeriod}</span>}
        </span>
        <span aria-hidden className="h-9 w-px shrink-0" style={{ background: rgba(vibe.accent, 0.25) }} />
        <span className="min-w-0 flex-1">
          <label
            htmlFor={`${id}-check`}
            className={cn('block text-[15px] font-semibold leading-snug after:absolute after:inset-0 after:rounded-2xl', block ? 'cursor-not-allowed' : 'cursor-pointer')}
          >
            {s.title}
          </label>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] leading-snug" style={{ color: vibe.textDim }}>
            {block ?? (end ? `Until ${end}` : 'Time to be announced')}
            {about && (
              <button
                type="button"
                aria-expanded={showDetails}
                aria-controls={`${id}-details`}
                aria-label={`Details for ${s.title}`}
                onClick={() => onDetails(!showDetails)}
                className="relative z-10 -mx-1.5 -my-1 inline-flex min-h-8 items-center gap-0.5 rounded-md px-1.5 font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-2"
                style={{ color: vibe.accent, ['--tw-ring-color' as string]: vibe.accent }}
              >
                Details
                <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform duration-200 motion-reduce:transition-none', showDetails && 'rotate-180')} />
              </button>
            )}
          </span>
        </span>
        {block && !checked
          ? <Lock aria-hidden className="h-4 w-4 shrink-0" style={{ color: vibe.textDim }} />
          : null}
        <Checkbox
          id={`${id}-check`}
          checked={checked}
          disabled={block != null}
          onCheckedChange={(v) => onToggle(s.id, v === true)}
          aria-label={s.title}
          className={cn('h-6 w-6 shrink-0 rounded-full', block && !checked && 'sr-only')}
          style={{ borderColor: rgba(vibe.accent, checked ? 1 : 0.55), background: checked ? vibe.accent : 'transparent', color: vibe.background }}
        />
      </div>
      {about && (
        <p
          id={`${id}-details`}
          hidden={!showDetails}
          className="relative z-10 animate-fade-in cursor-auto whitespace-pre-line px-4 pb-4 text-[14px] leading-relaxed motion-reduce:animate-none"
        >
          {about}
        </p>
      )}
      {join && <JoinSwitch title={s.title} join={join} vibe={vibe} onJoin={(type) => rules.onJoin?.(s.id, type)} />}
    </div>
  );
}

const JOIN_OPTIONS: { type: JoinType; label: string; icon: typeof User }[] = [
  { type: 'participant', label: 'Participate', icon: User },
  { type: 'spectator', label: 'Spectate', icon: Eye },
];

/**
 * Participate or Spectate, under a ticked track. Where nobody can participate,
 * the reason. An 8th grader on a track they can only watch sees no switch.
 */
function JoinSwitch({ title, join, vibe, onJoin }: { title: string; join: TrackJoin; vibe: VerseVibe; onJoin: (type: JoinType) => void }) {
  if (!join.choice) {
    return (
      <p className="relative z-10 flex items-center gap-1.5 px-4 pb-3.5 text-[13px] font-semibold">
        <Eye aria-hidden className="h-4 w-4 shrink-0" style={{ color: vibe.accent }} /> You'll spectate this track.
      </p>
    );
  }
  return (
    <div className="relative z-10 px-4 pb-3.5">
      <div role="radiogroup" aria-label={`How to join ${title}`} className="flex gap-1 rounded-xl p-1" style={{ background: rgba(vibe.accent, 0.12) }}>
        {JOIN_OPTIONS.map(({ type, label, icon: Icon }) => {
          const on = join.type === type;
          const off = type === 'participant' && join.block != null;
          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={off}
              onClick={() => onJoin(type)}
              className={cn(
                'flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-bold outline-none transition-colors duration-200 focus-visible:ring-2',
                off && 'cursor-not-allowed opacity-45',
              )}
              style={{ background: on ? vibe.accent : 'transparent', color: on ? vibe.background : vibe.text, ['--tw-ring-color' as string]: vibe.accent }}
            >
              <Icon aria-hidden className="h-4 w-4" /> {label}
            </button>
          );
        })}
      </div>
      {join.block && <p className="mt-1.5 text-[13px] leading-snug" style={{ color: vibe.textDim }}>{join.block}</p>}
    </div>
  );
}

/** The open discipline's tracks, then the rest behind "Tracks in other disciplines". */
export function DisciplineTracks({
  discipline, disciplines, rules, showOthers, onShowOthers, onToggle,
}: {
  discipline: DisciplineInfo;
  disciplines: DisciplineInfo[];
  rules: TrackRules;
  showOthers: boolean;
  onShowOthers: (show: boolean) => void;
  onToggle: (id: string, on: boolean) => void;
}) {
  const { theme } = useTheme();
  const [detailsOf, setDetailsOf] = useState<string | null>(null);
  const others = disciplines.filter((d) => d.name !== discipline.name && rules.all.some((s) => s.track === d.name));
  const pickedElsewhere = rules.all.filter((s) => s.track !== discipline.name && rules.picked.has(s.id)).length;
  return (
    <section className="space-y-4" aria-labelledby="discipline-tracks">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="discipline-tracks" className="font-display text-2xl font-bold tracking-tight">Tracks in {discipline.label}</h2>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {rules.picked.size === 0 ? 'None picked yet' : `${rules.picked.size} picked`}
        </p>
      </div>
      <TrackCards discipline={discipline} rules={rules} onToggle={onToggle} detailsOf={detailsOf} onDetails={setDetailsOf} />
      {others.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            aria-expanded={showOthers}
            onClick={() => onShowOthers(!showOthers)}
            className="flex w-full items-center gap-2 rounded-lg py-2 text-left"
          >
            <span className="flex-1 font-display text-lg font-bold tracking-tight">Tracks in other disciplines</span>
            {pickedElsewhere > 0 && <span className="text-sm font-semibold text-emerald">{pickedElsewhere} picked</span>}
            <ChevronDown className={cn('h-5 w-5 transition-transform duration-200', showOthers && 'rotate-180')} />
          </button>
          {showOthers && (
            <div className="mt-3 space-y-6">
              {others.map((d) => (
                <div key={d.name} className="space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold" style={{ color: vibeFor(d.name, theme).accent }}>
                    <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: vibeFor(d.name, theme).accent }} />
                    {d.label}
                  </h3>
                  <TrackCards discipline={d} rules={rules} onToggle={onToggle} detailsOf={detailsOf} onDetails={setDetailsOf} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
