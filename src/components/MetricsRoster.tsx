// The organizer's list of people on the Metrics page: who signed up, for which
// tracks, and each person's day in time order. Names and emails come from
// fetch_summit_metrics (admins only); test accounts are already left out there.
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Search } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { MOCK_SESSIONS, sessionPlace, type Session } from '../models/sessions';
import { NO_GRADE_LABEL, NO_SCHOOL_LABEL, type MetricsRegistration, type RosterEntry } from '../models/metrics';
import { roleLabelFor } from '../models/roles';
import { toMinutes } from '../services/summitContent';

const PAGE = 25;

const TYPE_LABEL: Record<MetricsRegistration['type'], string> = {
  participant: 'Participating',
  spectator: 'Spectating',
  expert: 'Expert',
};

const TYPE_CLASS: Record<MetricsRegistration['type'], string> = {
  participant: 'bg-emerald/15 text-emerald',
  spectator: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  expert: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
};

export function TypeBadge({ type }: { type: MetricsRegistration['type'] }) {
  return <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', TYPE_CLASS[type])}>{TYPE_LABEL[type]}</span>;
}

interface Stop {
  reg: MetricsRegistration;
  session: Session | undefined;
  title: string;
  minutes: number;
}

/** A person's tracks in time order; tracks with no time go last. */
function stopsFor(regs: MetricsRegistration[], sessions: Map<string, Session>): Stop[] {
  return regs
    .map((reg) => {
      const session = sessions.get(reg.sessionId);
      return { reg, session, title: session?.title ?? 'A track that was removed', minutes: session ? toMinutes(session.time) : NaN };
    })
    .sort((a, b) => {
      const am = Number.isNaN(a.minutes) ? Infinity : a.minutes;
      const bm = Number.isNaN(b.minutes) ? Infinity : b.minutes;
      return am - bm || a.title.localeCompare(b.title);
    });
}

function personLine(p: RosterEntry['person']): string {
  // The database calls spectators parentSpectator; the website's role list calls them attendee.
  const parts = [roleLabelFor(p.role === 'parentSpectator' ? 'attendee' : p.role)];
  if (p.school !== NO_SCHOOL_LABEL) parts.push(p.school);
  if (p.grade !== NO_GRADE_LABEL) parts.push(/^\d+$/.test(p.grade) ? `Grade\u00a0${p.grade}` : p.grade);
  return parts.join(' · ');
}

export default function MetricsRoster({
  entries,
  emptyText,
  noun,
  badge,
  showTimes,
}: {
  entries: RosterEntry[];
  emptyText: string;
  /** "people" or "experts", for the search box and the count line. */
  noun: string;
  /** Something extra beside a name, e.g. an expert's verification. */
  badge?: (entry: RosterEntry) => ReactNode;
  /** False while track times are hidden from everyone else. */
  showTimes: boolean;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const sessions = useMemo(() => new Map(MOCK_SESSIONS.map((s) => [s.id, s])), [entries]);

  const q = query.trim().toLowerCase();
  const matches = q
    ? entries.filter(({ person: p, registrations }) =>
        [p.name, p.email ?? '', p.school, ...registrations.map((r) => sessions.get(r.sessionId)?.title ?? '')]
          .some((text) => text.toLowerCase().includes(q)))
    : entries;
  const shown = showAll || q ? matches : matches.slice(0, PAGE);

  if (entries.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, email, school or track"
          aria-label={`Search ${noun}`}
          className="pl-9"
        />
      </div>
      {!showTimes && (
        <p className="text-xs text-muted-foreground">Track times are hidden from everyone else until they are final. You see the current draft times.</p>
      )}
      {matches.length === 0 ? (
        <p className="text-sm text-muted-foreground">No {noun} match “{query.trim()}”.</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
          {shown.map((entry) => {
            const { person: p, registrations } = entry;
            const stops = stopsFor(registrations, sessions);
            const isOpen = open.has(p.id);
            const panelId = `roster-${p.id}`;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => toggle(p.id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{p.name}</span>
                      {badge?.(entry)}
                    </div>
                    <p className="text-xs text-muted-foreground">{personLine(p)}</p>
                    {stops.length > 0 && (
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{stops.map((s) => s.title).join(', ')}</p>
                    )}
                  </div>
                  <span className="flex shrink-0 items-center gap-1 pt-0.5 text-xs tabular-nums text-muted-foreground">
                    {stops.length === 0 ? 'No tracks' : `${stops.length} track${stops.length === 1 ? '' : 's'}`}
                    <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-180')} />
                  </span>
                </button>
                {isOpen && (
                  <div id={panelId} className="space-y-3 bg-muted/30 px-4 pb-4 pt-1">
                    {p.email && (
                      <a href={`mailto:${p.email}`} className="text-sm text-emerald hover:underline">{p.email}</a>
                    )}
                    {stops.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Not signed up for a track yet.</p>
                    ) : (
                      <ol aria-label={`${p.name}'s schedule`} className="space-y-2">
                        {stops.map(({ reg, session, title }) => (
                          <li key={reg.sessionId} className="flex items-start gap-3 rounded-xl border border-border bg-background px-3 py-2 text-sm">
                            <span className="w-16 shrink-0 pt-px text-xs tabular-nums text-muted-foreground sm:w-20 sm:text-sm sm:pt-0">{session?.time || 'No time'}</span>
                            <div className="min-w-0 flex-1">
                              {session ? (
                                <Link to={`/sessions/${session.id}`} className="font-medium hover:underline">{title}</Link>
                              ) : (
                                <span className="font-medium text-muted-foreground">{title}</span>
                              )}
                              <p className="text-xs text-muted-foreground">
                                {[reg.disciplineName, session?.duration, session ? sessionPlace(session) : null].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                            <TypeBadge type={reg.type} />
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!q && !showAll && matches.length > PAGE && (
        <button type="button" onClick={() => setShowAll(true)} className="text-sm font-medium text-emerald hover:underline">
          Show all {matches.length} {noun}
        </button>
      )}
    </div>
  );
}
