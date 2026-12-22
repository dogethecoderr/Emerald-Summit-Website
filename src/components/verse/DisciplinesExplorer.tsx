import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarDays, Check, LayoutDashboard } from '@/components/icons';
import DisciplineWorld from './DisciplineWorld';
import TrackCalendar from './TrackCalendar';
import {
  VerseBadge,
  VersePortalProvider,
  originOf,
  sessionsFor,
  useOpenVerse,
} from './ExploreVerses';
import { useAuth } from '../../context/AuthContext';
import { ownScheduleKind, useSchedule } from '../../context/ScheduleContext';
import { useTheme } from '../../context/ThemeContext';
import { countWord, USER_DISCIPLINES, type DisciplineInfo } from '../../models/disciplines';
import { rgba, vibeFor, type VerseVibe } from '../../models/verseVibes';
import { useSummitContent } from '../../services/summitContent';
import { cn } from '@/lib/utils';

function useWideScreen(): boolean {
  const query = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => window.matchMedia?.(query).matches ?? true);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const onChange = () => setWide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return wide;
}

const OPEN_FLEX = 4.2;
const ROW_GAP = 10; // gap-2.5

/** A panel world's fixed canvas: the open panel's width, the row's height. */
interface WorldBox { w: number; h: number; strip: number }

/**
 * Measures the wide row so every panel's canvas can stay one fixed size (the
 * open panel's) while the panels grow and shrink: a canvas resized on every
 * frame of the 300 ms hover reallocates its buffer each time and stutters.
 */
function useWorldBox(): [(el: HTMLDivElement | null) => void, WorldBox | null] {
  const [box, setBox] = useState<WorldBox | null>(null);
  const ro = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    ro.current?.disconnect();
    ro.current = null;
    if (!el) return;
    const measure = () => {
      const n = USER_DISCIPLINES.length;
      const r = el.getBoundingClientRect();
      const unit = Math.max(0, r.width - ROW_GAP * (n - 1)) / (OPEN_FLEX + n - 1);
      const w = Math.round(unit * OPEN_FLEX);
      const h = Math.round(r.height);
      // A collapsed strip's world fills the strip's width, as it did when the canvas was the strip.
      setBox(w && h ? { w, h, strip: unit / Math.min(w, h) } : null);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      ro.current = new ResizeObserver(measure);
      ro.current.observe(el);
    }
  }, []);
  return [ref, box];
}

/** What the explorer hands its frame to draw the header with. */
export interface ExplorerHeader {
  view: ExploreView;
  /** One line under the title, for the view showing. */
  sub: string;
}

/**
 * The Disciplines tab's content: every discipline (from the database) side by
 * side, each a panel in its own colors and live motif, or the calendar of
 * tracks by time. On wide screens the panels sit in a row and the one under
 * the pointer (or keyboard focus) opens up to show its tracks; on phones they
 * stack. Each opens its discipline page; a track chip opens it on that session.
 *
 * Used by the app's Disciplines page and the landing page's Disciplines
 * section, so signed-out visitors browse exactly what the app shows. They
 * can open every discipline and track; "Add to my day" asks them to sign up
 * (SessionView) and brings them back to the track afterwards.
 */
export default function DisciplinesExplorer({ header }: { header: (h: ExplorerHeader) => ReactNode }) {
  const { session, profile } = useAuth();
  const { listFor, spectating } = useSchedule();
  const kind = ownScheduleKind(profile?.role);
  // Every role can add sessions in the app; the session page offers the role's choices.
  // Signed out, the + is there too: it opens the track and asks them to sign up.
  const canAdd = profile != null || session == null;
  const canSchedule = kind != null || profile?.role === 'attendee';
  const mine = new Set([...(kind ? listFor(kind) : []), ...spectating]);
  return (
    <VersePortalProvider mine={mine} canSchedule={canSchedule} canAdd={canAdd}>
      <ExplorerBody mine={mine} header={header} />
    </VersePortalProvider>
  );
}

function ExplorerBody({ mine, header }: { mine: Set<string>; header: (h: ExplorerHeader) => ReactNode }) {
  useSummitContent();
  const [rowRef, worldBox] = useWorldBox();
  const wide = useWideScreen();
  const [active, setActive] = useState(0);
  const count = countWord(USER_DISCIPLINES.length);
  // Disciplines (the panels) unless ?view=calendar, so Back from a track page
  // comes back to the view it was opened from.
  const [params, setParams] = useSearchParams();
  const view: ExploreView = params.get('view') === 'calendar' ? 'calendar' : 'disciplines';
  const setView = (next: ExploreView) =>
    setParams(
      (cur) => {
        const p = new URLSearchParams(cur);
        if (next === 'calendar') p.set('view', 'calendar');
        else p.delete('view');
        return p;
      },
      { replace: true, preventScrollReset: true },
    );

  // Arrow keys walk the row; Home and End jump to the ends.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = USER_DISCIPLINES.length - 1;
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? Math.min(active + 1, last)
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? Math.max(active - 1, 0)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (next == null) return;
    e.preventDefault();
    setActive(next);
    document.getElementById(`verse-panel-${USER_DISCIPLINES[next].name}`)?.focus();
  };

  return (
    <>
      {header({
        view,
        sub:
          view === 'calendar'
            ? 'Every track at the Summit by time of day. Open one to see its page.'
            : `Every track at the Summit lives in one of ${count} disciplines. Open one to see its tracks.`,
      })}
      <ViewToggle view={view} onChange={setView} />

      {view === 'calendar' ? (
        <TrackCalendar mine={mine} />
      ) : wide ? (
        <div
          ref={rowRef}
          role="list"
          onKeyDown={onKeyDown}
          className="flex h-[min(76svh,720px)] min-h-[520px] gap-2.5"
        >
          {USER_DISCIPLINES.map((d, i) => (
            <VersePanel
              key={d.name}
              discipline={d}
              index={i}
              expanded={i === active}
              mine={mine}
              worldBox={worldBox}
              onActivate={() => setActive(i)}
            />
          ))}
        </div>
      ) : (
        <div role="list" className="space-y-3">
          {USER_DISCIPLINES.map((d, i) => (
            <VersePanel key={d.name} discipline={d} index={i} expanded stacked mine={mine} />
          ))}
        </div>
      )}
    </>
  );
}

export type ExploreView = 'disciplines' | 'calendar';

const VIEWS: { id: ExploreView; label: string; hint: string; icon: typeof CalendarDays }[] = [
  { id: 'disciplines', label: 'Disciplines', hint: 'Browse tracks by topic', icon: LayoutDashboard },
  { id: 'calendar', label: 'Summit Schedule', hint: 'See the whole day, hour by hour', icon: CalendarDays },
];

/** Set once this browser has shown the Summit Schedule, so the note pointing to it stays away. */
const SCHEDULE_SEEN_KEY = 'summit_schedule_seen';

function scheduleSeen(): boolean {
  try {
    return localStorage.getItem(SCHEDULE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * A pen-sketched arrow to the Summit Schedule tab, until the first switch.
 * Hidden from screen readers: the tab already says what it does.
 */
function ScheduleNote() {
  return (
    <div aria-hidden className="pointer-events-none mb-1 flex items-end justify-end gap-1 pr-6 text-emerald dark:text-primary xl:absolute xl:bottom-full xl:right-0 xl:pr-14">
      <span className="mb-5 -rotate-3 whitespace-nowrap font-hand text-[22px] sm:text-[26px] leading-none xl:mb-7 xl:text-[32px]">switch to see the schedule!</span>
      <svg viewBox="0 0 90 80" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="h-14 w-16 shrink-0 xl:h-20 xl:w-[90px]">
        <path d="M4 33c13-10 29-14 40-9 11 6 8 20-2 20-9-1-9-14 3-20 14-6 27 4 28 21 1 9-1 18-4 27" />
        <path d="M57 60c4 4 8 9 11 14 5-6 10-10 17-13" />
      </svg>
    </div>
  );
}

/**
 * Switches between the discipline panels and the calendar of tracks by time:
 * two wide tabs right above them, so the schedule is hard to miss.
 */
function ViewToggle({ view, onChange }: { view: ExploreView; onChange: (v: ExploreView) => void }) {
  const [seen, setSeen] = useState(scheduleSeen);
  useEffect(() => {
    if (view !== 'calendar') return;
    setSeen(true);
    try {
      localStorage.setItem(SCHEDULE_SEEN_KEY, '1');
    } catch {
      // Storage is blocked: the note comes back next visit.
    }
  }, [view]);
  return (
    <div className="relative mb-5">
      {!seen && view !== 'calendar' && <ScheduleNote />}
      <div role="group" aria-label="View" className="grid grid-cols-2 gap-1.5 rounded-[22px] border border-border bg-card p-1.5 shadow-sm">
        {VIEWS.map(({ id, label, hint, icon: Icon }) => {
          const on = view === id;
          return (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={on}
              onClick={() => onChange(id)}
              className={cn(
                'group relative flex min-w-0 flex-col items-start gap-2 rounded-2xl px-3 py-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-emerald sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-4',
                on ? 'text-white' : 'text-foreground hover:bg-emerald/10',
              )}
            >
              {on && (
                <motion.span
                  layoutId="explore-view-pill"
                  className="absolute inset-0 rounded-2xl bg-emerald-deep shadow-[0_4px_14px_-6px_rgba(10,95,67,0.8)]"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                />
              )}
              <span
                className={cn(
                  'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11',
                  on ? 'bg-white/15' : 'bg-emerald/15 text-emerald dark:text-primary',
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="relative min-w-0">
                <span className="block font-display text-[15px] font-bold leading-tight tracking-tight sm:text-lg">{label}</span>
                <span className={cn('mt-0.5 block text-xs leading-snug sm:text-sm', on ? 'text-white/80' : 'text-muted-foreground')}>{hint}</span>
              </span>
              {!on && <ArrowRight className="relative ml-auto hidden h-5 w-5 shrink-0 text-emerald transition-transform group-hover:translate-x-0.5 dark:text-primary sm:block" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const OPEN_WORLD = { fx: 0.5, fy: 0.19, fill: 0.5 };
const STRIP_WORLD = { fx: 0.5, fy: 0.24, fill: 1.0 };
const STACKED_WORLD = { fx: 0.7, fy: 0.52, fill: 0.92 };

function VersePanel({
  discipline,
  index,
  expanded,
  stacked,
  mine,
  worldBox,
  onActivate,
}: {
  discipline: DisciplineInfo;
  index: number;
  expanded: boolean;
  /** Phone layout: a full-width card, always open. */
  stacked?: boolean;
  mine: Set<string>;
  /** Wide row: the fixed canvas size every panel's world uses (see useWorldBox). */
  worldBox?: WorldBox | null;
  onActivate?: () => void;
}) {
  const { theme } = useTheme();
  const openVerse = useOpenVerse();
  const vibe = vibeFor(discipline.name, theme);
  const sessions = sessionsFor(discipline.name);
  const seatsOpen = sessions.reduce((sum, s) => sum + Math.max(s.capacity - s.enrolled, 0), 0);
  const onDay = sessions.filter((s) => mine.has(s.id)).length;
  const number = String(index + 1).padStart(2, '0');

  return (
    <div
      role="listitem"
      id={`verse-panel-${discipline.name}`}
      tabIndex={stacked ? undefined : 0}
      aria-label={discipline.label}
      aria-expanded={stacked ? undefined : expanded}
      onMouseEnter={onActivate}
      onFocus={onActivate}
      onClick={(e) => {
        // A collapsed panel opens on tap first (touch has no hover).
        if (!expanded) onActivate?.();
        else if (e.target === e.currentTarget) openVerse(discipline.name, originOf(e));
      }}
      className={cn(
        'group relative overflow-hidden rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        stacked
          ? 'min-h-[300px]'
          : 'min-w-0 cursor-pointer transition-[flex-grow] duration-300 ease-brand-out motion-reduce:transition-none',
        !stacked && (expanded ? 'flex-[4.2]' : 'flex-[1]'),
      )}
      style={{
        background: vibe.background,
        color: vibe.text,
        ['--tw-ring-color' as string]: vibe.accent,
        boxShadow: `inset 0 0 0 1px ${rgba(vibe.accent, expanded ? 0.45 : 0.22)}`,
      }}
    >
      {/* Wide row: the canvas keeps the open panel's size, centred and clipped by
          the panel, so a hover only moves the camera instead of resizing it. */}
      <div
        className={stacked ? 'absolute inset-x-0 top-0 h-[170px]' : 'pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2'}
        style={stacked ? undefined : { width: worldBox ? worldBox.w : '100%' }}
      >
        <DisciplineWorld
          discipline={discipline.name}
          vibe={vibe}
          theme={theme}
          // Collapsed: the world fills the strip, cropped. Open: it floats above the text.
          targets={stacked ? STACKED_WORLD : expanded ? OPEN_WORLD : worldBox ? { ...STRIP_WORLD, fill: worldBox.strip } : STRIP_WORLD}
          interactive={expanded && !stacked}
          delay={150 + index * 110}
          className="absolute inset-0"
        />
      </div>
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(180deg, ${rgba(vibe.background, 0)} 0%, ${rgba(vibe.background, 0.12)} 40%, ${rgba(vibe.background, 0.78)} 66%, ${rgba(vibe.background, 0.95)} 100%)`,
        }}
        aria-hidden
      />

      {!stacked && (
        <div
          className={cn(
            'pointer-events-none absolute inset-0 flex flex-col items-center justify-between py-6 transition-opacity duration-300',
            expanded ? 'opacity-0' : 'opacity-100 delay-150',
          )}
          aria-hidden={expanded}
        >
          <span
            className="font-display text-[26px] font-extrabold tracking-tight [writing-mode:vertical-rl] rotate-180 xl:text-[30px]"
            style={{ color: vibe.text }}
          >
            {discipline.label}
          </span>
          <span className="font-mono text-[12px] font-semibold" style={{ color: vibe.accent }}>
            {number}
          </span>
        </div>
      )}

      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 flex flex-col p-6 sm:p-8',
          stacked ? 'relative min-h-[300px] justify-end pt-32 sm:pt-32' : 'top-0 justify-end transition-opacity duration-300',
          !stacked && (expanded ? 'opacity-100 delay-200' : 'opacity-0'),
        )}
        aria-hidden={!stacked && !expanded}
      >
        <div className="flex items-center gap-3">
          <VerseBadge vibe={vibe} size={stacked ? 40 : 48} />
          <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: vibe.accent }}>
            {number} / {String(USER_DISCIPLINES.length).padStart(2, '0')}
          </span>
        </div>
        <h2
          className={cn(
            'mt-4 font-display font-extrabold leading-[1.02] tracking-tight',
            stacked ? 'text-4xl' : 'text-[clamp(2rem,3.4vw,3.75rem)]',
          )}
        >
          {discipline.label}
        </h2>
        <p className="mt-2 text-[15px]" style={{ color: vibe.textDim }}>
          {discipline.description}
        </p>
        <p className="mt-3 text-[14px]">
          <span className="font-bold">{sessions.length} {sessions.length === 1 ? 'track' : 'tracks'}</span>
          {' · '}
          {seatsOpen} seats open
          {onDay > 0 && (
            <span className="ml-2 inline-flex items-center gap-1 font-bold" style={{ color: vibe.accent }}>
              <Check className="h-3.5 w-3.5" /> {onDay} on your day
            </span>
          )}
        </p>

        <div className="pointer-events-auto mt-4 flex flex-wrap gap-2">
          {/* One chip per session, named exactly like it. It opens the
              discipline's world straight on that session. */}
          {sessions.map((s) => (
            <Link
              key={s.id}
              to={`/sessions/${s.id}`}
              tabIndex={stacked || expanded ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                openVerse(discipline.name, originOf(e), s.id);
              }}
              className="rounded-full px-3 py-1 text-[12.5px] font-semibold transition-transform hover:-translate-y-0.5"
              style={{
                background: rgba(vibe.surface, 0.78),
                color: vibe.text,
                border: `1px solid ${rgba(vibe.accent, 0.32)}`,
              }}
            >
              {s.title}
            </Link>
          ))}
        </div>

        <div className="pointer-events-auto mt-5">
          <EnterButton
            vibe={vibe}
            label={`Enter ${discipline.label}`}
            tabIndex={stacked || expanded ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              openVerse(discipline.name, originOf(e));
            }}
          />
        </div>
      </div>
    </div>
  );
}

function EnterButton({
  vibe,
  label,
  tabIndex,
  onClick,
}: {
  vibe: VerseVibe;
  label: string;
  tabIndex: number;
  onClick: (e: React.MouseEvent<HTMLElement>) => void;
}) {
  return (
    <button
      type="button"
      tabIndex={tabIndex}
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-transform hover:translate-x-0.5"
      style={{ background: vibe.accent, color: vibe.background }}
    >
      {label} <ArrowRight className="h-4 w-4" />
    </button>
  );
}
