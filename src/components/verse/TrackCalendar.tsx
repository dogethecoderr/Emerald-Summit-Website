import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Check } from '@/components/icons';
import DisciplineWorld from './DisciplineWorld';
import { sessionsFor } from './ExploreVerses';
import { reducedMotion } from './useCircleReveal';
import { useTheme } from '../../context/ThemeContext';
import { USER_DISCIPLINES } from '../../models/disciplines';
import type { Session } from '../../models/sessions';
import {
  axisLabel,
  clockLabel,
  layoutGroups,
  trackSpan,
  type Placed,
} from '../../models/summitDay';
import { EXHIBIT_NOTE } from '../../models/exhibitTeams';
import { scheduleGroups } from '../../models/trackOrder';
import { SUMMIT_DAY_BLOCKS } from '../../models/dayBlocks';
import { rgba, vibeFor, type VerseVibe } from '../../models/verseVibes';
import LoadFailed from '../LoadFailed';
import { contentFailed, toMinutes, useSummitContent } from '../../services/summitContent';
import { useSiteSwitches } from '../../services/siteSwitches';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { EASE_OUT } from '@/lib/motion';
import { cn } from '@/lib/utils';

/** Half an hour, in px: taller on phones, where tracks side by side are narrow. */
const SLOT_PX = 46;
const PHONE_SLOT_PX = 60;
const HEADER_PX = 52;
const TIME_COL_PX = 64;
const PHONE_TIME_COL_PX = 50;
const COL_MIN_PX = 130;
/** The narrowest a lane gets when tracks run side by side. */
const LANE_MIN_PX = 96;
/** The view's height: the same box the discipline panels fill. */
const VIEW_H = 'max(520px, min(76svh, 720px))';
/** Where each column's world sits: centred, filling the column's width. */
const COLUMN_WORLD = { fx: 0.5, fy: 0.42, fill: 0.95 };

interface Column {
  id: string;
  label: string;
  vibe: VerseVibe;
  placed: Placed<Session>[];
  /** Most tracks side by side at once: the column widens to fit them. */
  lanes: number;
}

/**
 * The Disciplines tab's calendar view: the Summit day top to bottom, one
 * column per discipline in its own colors and live world, each track a block
 * at its time. A block opens the track's page. The shared parts of the day
 * (check-in, keynote, lunch, closing) run across every column.
 */
export default function TrackCalendar({ mine }: { mine: Set<string> }) {
  useSummitContent();
  const { theme } = useTheme();
  const { showTimes, loaded } = useSiteSwitches();
  const scroller = useRef<HTMLDivElement>(null);
  // Phones show one discipline at a time, picked from a row of chips; wider
  // screens show them all side by side.
  const phone = usePhone();
  const [picked, setPicked] = useState<string | null>(null);
  const slot = phone ? PHONE_SLOT_PX : SLOT_PX;
  const PX = slot / 30;
  const body = useRef<HTMLDivElement>(null);

  const columns: Column[] = USER_DISCIPLINES.map((d) => {
    const placed = layoutGroups(scheduleGroups(d.name, sessionsFor(d.name)).map((group) => group.flatMap((s) => {
      const span = trackSpan(s);
      return span ? [{ item: s, ...span, over: s.spectateOnly, under: s.teamExhibit }] : [];
    })));
    const lanes = Math.max(1, ...placed.map((p) => p.lanes));
    return { id: d.name, label: d.label, vibe: vibeFor(d.name, theme), placed, lanes };
  });
  const pickedColumn = columns.find((c) => c.id === picked) ?? columns[0];
  const shown = phone && pickedColumn ? [pickedColumn] : columns;
  const tbd = USER_DISCIPLINES.flatMap((d) =>
    sessionsFor(d.name)
      .filter((s) => !trackSpan(s))
      .map((s) => ({ s, vibe: vibeFor(d.name, theme) })),
  );

  const bands = SUMMIT_DAY_BLOCKS.map((b) => ({ ...b, from: toMinutes(b.start), to: toMinutes(b.end) }));
  const allSpans = [...columns.flatMap((c) => c.placed), ...bands.map((b) => ({ start: b.from, end: b.to }))];
  const dayStart = Math.floor(Math.min(...allSpans.map((p) => p.start)) / 30) * 30;
  const dayEnd = Math.ceil(Math.max(...allSpans.map((p) => p.end)) / 30) * 30;
  const height = (dayEnd - dayStart) * PX;
  const slots = useMemo(() => {
    const out: number[] = [];
    for (let m = dayStart; m <= dayEnd; m += 30) out.push(m);
    return out;
  }, [dayStart, dayEnd]);
  const firstTrack = Math.min(...columns.flatMap((c) => c.placed.map((p) => p.start)));

  // False until the tracks and the day's shared parts have loaded.
  const ready = allSpans.length > 0;

  // Opens on the hour before the first track (the keynote), not the check-in.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !Number.isFinite(firstTrack)) return;
    el.scrollTop = Math.max(0, (firstTrack - 60 - dayStart) * PX - 6);
    // Only once the calendar first shows (times load after the page).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTimes, ready, phone ? pickedColumn?.id : null]);

  // Columns, bands and blocks settle in one after another, left to right.
  useLayoutEffect(() => {
    const root = body.current;
    if (!root || reducedMotion()) return;
    root.querySelectorAll<HTMLElement>('[data-cal-rise]').forEach((el) => {
      const order = Number(el.dataset.calRise) || 0;
      el.animate?.(
        [
          { opacity: 0, transform: 'translateY(14px) scale(0.97)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ],
        { duration: 650, delay: 120 + order, easing: EASE_OUT, fill: 'backwards' },
      );
    });
    // Only on first show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTimes, ready, phone ? pickedColumn?.id : null]);

  if (contentFailed()) return <LoadFailed />;
  // Times stay hidden until the backend says to show them.
  if (!loaded || (showTimes && !ready)) return <div className="animate-pulse rounded-[22px] bg-muted" style={{ height: VIEW_H }} />;
  if (!showTimes) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-3 rounded-[22px] border border-border bg-card px-6 text-center"
        style={{ height: VIEW_H }}
      >
        <CalendarDays className="h-10 w-10 text-emerald" />
        <p className="font-display text-xl font-bold">Track times are coming soon</p>
        <p className="max-w-md text-sm text-muted-foreground">
          The calendar fills in once the Summit's times are posted. Until then, switch back to Disciplines to see every track.
        </p>
      </div>
    );
  }

  // A column with tracks side by side gets room for each, like TechVerse's
  // parallel presentations; the rest share what is left.
  const colMin = (c: Column) => Math.max(COL_MIN_PX, c.lanes * LANE_MIN_PX);
  const gridColumns = phone
    ? `${PHONE_TIME_COL_PX}px minmax(${pickedColumn && pickedColumn.lanes > 2 ? colMin(pickedColumn) : 0}px, 1fr)`
    : `${TIME_COL_PX}px ${columns.map((c) => `minmax(${colMin(c)}px, ${Math.max(1, c.lanes * 0.8)}fr)`).join(' ')}`;
  const minWidth = phone ? undefined : TIME_COL_PX + columns.reduce((sum, c) => sum + colMin(c), 0);

  return (
    <div>
      {phone && (
        <div role="group" aria-label="Discipline" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6">
          {columns.map((c) => {
            const on = c.id === pickedColumn?.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setPicked(c.id)}
                className="inline-flex shrink-0 items-center rounded-full px-4 py-2 text-[13px] font-bold transition-[background-color,color,box-shadow] duration-200"
                style={{
                  background: on ? c.vibe.accent : c.vibe.surface,
                  color: on ? c.vibe.background : c.vibe.text,
                  boxShadow: `inset 0 0 0 1px ${rgba(c.vibe.accent, on ? 1 : 0.4)}`,
                }}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}
      <div
        ref={scroller}
        role="region"
        aria-label="Tracks by time"
        tabIndex={0}
        className="relative overflow-auto overscroll-contain rounded-[22px] border border-border bg-background outline-none focus-visible:ring-2 focus-visible:ring-emerald"
        style={{ height: VIEW_H }}
      >
        <div ref={body} className="grid" style={{ gridTemplateColumns: gridColumns, minWidth }}>
          {/* Header row: stays put while the day scrolls under it. */}
          <div className="sticky left-0 top-0 z-30 border-b border-r border-border bg-background" style={{ height: HEADER_PX }} />
          {shown.map((c, i) => (
            <div
              key={c.id}
              className="sticky top-0 z-20 flex items-center px-3"
              style={{
                height: HEADER_PX,
                background: `linear-gradient(180deg, ${c.vibe.background} 0%, ${c.vibe.surface} 100%)`,
                color: c.vibe.text,
                boxShadow: `inset 0 -2px 0 ${c.vibe.accent}, inset ${i === 0 ? 0 : 1}px 0 0 ${rgba(c.vibe.text, 0.08)}`,
              }}
            >
              {/* Just the name: no logo or track count. */}
              <div className="min-w-0 truncate font-display text-[15px] font-extrabold tracking-tight">{c.label}</div>
            </div>
          ))}

          {/* Time axis */}
          <div className="sticky left-0 z-[15] border-r border-border bg-background" style={{ height }}>
            {slots.map((m) => (
              <span
                key={m}
                className={
                  m % 60 === 0
                    ? 'absolute right-2.5 text-[11.5px] font-bold text-foreground'
                    : 'absolute right-2.5 text-[10.5px] font-medium text-muted-foreground'
                }
                style={{ top: m === dayStart ? 4 : m === dayEnd ? (m - dayStart) * PX - 16 : (m - dayStart) * PX - 7 }}
              >
                {axisLabel(m)}
              </span>
            ))}
          </div>

          {/* One column per discipline: its world behind, its tracks on top. */}
          {shown.map((c, ci) => (
            <div
              key={c.id}
              className="relative"
              style={{
                gridRow: 2,
                gridColumn: ci + 2,
                height,
                background: c.vibe.background,
                color: c.vibe.text,
                boxShadow: ci === 0 ? undefined : `inset 1px 0 0 ${rgba(c.vibe.text, 0.08)}`,
              }}
            >
              <div className="pointer-events-none absolute inset-0" aria-hidden>
                <div className="sticky overflow-hidden" style={{ top: HEADER_PX, height: `calc(${VIEW_H} - ${HEADER_PX + 2}px)` }}>
                  <DisciplineWorld
                    discipline={c.id}
                    vibe={c.vibe}
                    theme={theme}
                    targets={COLUMN_WORLD}
                    delay={150 + ci * 110}
                    className="absolute inset-0 opacity-70"
                  />
                  <span
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(180deg, ${rgba(c.vibe.background, 0.15)} 0%, ${rgba(c.vibe.background, 0.55)} 55%, ${rgba(c.vibe.background, 0.85)} 100%)`,
                    }}
                  />
                </div>
              </div>
              {/* Half-hour lines, stronger on the hour. */}
              <div
                className="pointer-events-none absolute inset-0"
                aria-hidden
                style={{
                  backgroundImage: `repeating-linear-gradient(180deg, transparent 0 ${slot * 2 - 1}px, ${rgba(c.vibe.text, 0.13)} ${slot * 2 - 1}px ${slot * 2}px), repeating-linear-gradient(180deg, transparent 0 ${slot - 1}px, ${rgba(c.vibe.text, 0.06)} ${slot - 1}px ${slot}px)`,
                  backgroundPosition: `0 ${((dayStart % 60) / 30) * -slot}px, 0 0`,
                }}
              />
              {c.placed.map((p, pi) => (
                <TrackBlock key={p.item.id} p={p} px={PX} dayStart={dayStart} vibe={c.vibe} mine={mine.has(p.item.id)} order={ci * 70 + pi * 45} />
              ))}
            </div>
          ))}

          {/* The shared parts of the day, across every column. */}
          <div className="pointer-events-none relative z-[5]" style={{ gridRow: 2, gridColumn: '2 / -1', height }}>
            {bands.map((b, i) => (
              <div
                key={b.title}
                data-cal-rise={i * 60}
                className={cn(
                  'absolute inset-x-1.5 flex items-center justify-center gap-3 overflow-hidden rounded-xl px-4 backdrop-blur-md',
                  b.isBreak
                    ? 'border border-dashed border-muted-foreground/40 bg-muted/90 text-foreground'
                    : 'text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6)] ring-1 ring-white/15',
                  // A column wider than the phone scrolls: start the name where it shows.
                  phone && (pickedColumn?.lanes ?? 1) > 2 && 'justify-start',
                )}
                style={{
                  top: (b.from - dayStart) * PX + 3,
                  height: (b.to - b.from) * PX - 6,
                  background: b.isBreak ? undefined : 'linear-gradient(100deg, rgba(10,95,67,0.92) 0%, rgba(12,122,85,0.88) 50%, rgba(10,95,67,0.92) 100%)',
                }}
              >
                <span className={cn('text-[12px] font-semibold', b.isBreak ? 'text-muted-foreground' : 'text-white/70')}>{clockLabel(b.from)}</span>
                <span className="font-display text-[15px] font-bold tracking-tight sm:text-base">{b.title}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {tbd.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Time to be announced</span>
          {tbd.map(({ s, vibe }) => (
            <Link
              key={s.id}
              to={`/sessions/${s.id}`}
              className="rounded-full px-3 py-1 text-[12.5px] font-semibold transition-transform hover:-translate-y-0.5"
              style={{ background: vibe.surface, color: vibe.text, border: `1px solid ${rgba(vibe.accent, 0.4)}` }}
            >
              {s.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** One track at its time; opens the track's page. */
function TrackBlock({
  p,
  px: PX,
  dayStart,
  vibe,
  mine,
  order,
}: {
  p: Placed<Session>;
  /** Pixels per minute. */
  px: number;
  dayStart: number;
  vibe: VerseVibe;
  mine: boolean;
  /** Entrance delay, in ms. */
  order: number;
}) {
  const s = p.item;
  const cols = p.lanes;
  const h = (p.end - p.start) * PX - 4;
  const roomy = h >= 74;
  // 15 minutes: one line. 30 minutes: start time and a one-line name.
  const tiny = h < 34;
  const short = h < 60;
  // Lying over an exhibit: solid, and in from the edges so the exhibit shows running on behind it.
  const inset = p.onTop ? 12 : cols > 1 ? 3 : 5;
  const block = (
    <Link
      to={`/sessions/${s.id}`}
      data-cal-rise={order}
      aria-label={`${s.title}, starts ${clockLabel(p.start)}${mine ? ', on your day' : ''}`}
      className={cn(
        'group absolute flex flex-col overflow-hidden rounded-[11px] outline-none transition-[transform,box-shadow] duration-200 ease-brand-out hover:-translate-y-0.5 focus-visible:ring-2 motion-reduce:transition-none',
        p.onTop ? 'z-[13]' : 'z-10 hover:z-[12] focus-visible:z-[12]',
      )}
      style={{
        top: (p.start - dayStart) * PX + 2,
        height: h,
        left: `calc(${(p.lane / cols) * 100}% + ${inset}px)`,
        width: `calc(${(p.span * 100) / cols}% - ${inset + (cols > 1 ? 3 : 5)}px)`,
        // Three or more side by side: less padding, so names keep their size.
        padding: tiny ? '0 9px' : short ? '2px 9px' : cols > 2 ? '7px 5px 7px 7px' : '8px 10px',
        justifyContent: short ? 'center' : 'flex-start',
        background: p.onTop ? vibe.surface : `linear-gradient(160deg, ${rgba(vibe.surface, 0.94)} 0%, ${rgba(vibe.surface, 0.84)} 100%)`,
        border: `1px solid ${rgba(vibe.accent, 0.32)}`,
        borderLeft: `3px solid ${vibe.accent}`,
        color: vibe.text,
        backdropFilter: 'blur(3px)',
        boxShadow: `0 6px 18px -10px ${rgba(vibe.background, 0.9)}`,
        ['--tw-ring-color' as string]: vibe.accent,
      }}
    >
      {/* A glow of the discipline's color under the pointer. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
        style={{ background: `radial-gradient(120% 90% at 0% 0%, ${rgba(vibe.accent, 0.22)} 0%, transparent 70%)` }}
      />
      {/* Its start time and name: no room or end time. */}
      {tiny ? (
        <span className="relative flex min-w-0 items-baseline gap-1.5">
          <span className="shrink-0 text-[10.5px] font-semibold" style={{ color: vibe.accent }}>
            {clockLabel(p.start)}
          </span>
          <span className="truncate text-[12px] font-bold leading-tight">{s.title}</span>
        </span>
      ) : (
        <>
          <span className="relative flex items-center gap-1 text-[10.5px] font-semibold leading-tight" style={{ color: vibe.accent }}>
            {clockLabel(p.start)}
            {mine && <Check className="ml-auto h-3 w-3 shrink-0" aria-hidden />}
          </span>
          <span
            lang="en"
            className={`relative text-[12.5px] font-bold [overflow-wrap:anywhere] ${short ? (h >= 50 ? 'line-clamp-2 leading-tight' : 'truncate leading-tight') : roomy ? 'mt-0.5 line-clamp-3 leading-snug' : 'mt-0.5 line-clamp-2 leading-snug'}`}
            style={{ hyphens: 'auto', WebkitHyphens: 'auto' }}
          >
            {s.title}
          </span>
        </>
      )}
    </Link>
  );
  if (!p.onTop && !s.teamExhibit) return block;
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>{block}</TooltipTrigger>
        <TooltipContent className="max-w-[17rem] text-[13px] leading-snug">
          {p.onTop && 'Exhibits stay open during this. '}{EXHIBIT_NOTE}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Phone-sized screens (under 768 px). */
function usePhone(): boolean {
  const query = '(max-width: 767px)';
  const [phone, setPhone] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const onChange = () => setPhone(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return phone;
}

