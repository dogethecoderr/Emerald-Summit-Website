// A checklist of every track, grouped by discipline, for choosing the tracks an
// expert serves in. Used by the expert's "Pick your tracks" sign-up step and
// by an admin's Edit tracks in Expert verification. A track that is full, or
// (while time conflicts are on) overlaps one already ticked, can't be ticked
// and says why; untick the other one first to move.
import { useId, useMemo, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Search } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { Session } from '../models/sessions';
import { trackBlock, trackGroups, trackTimeLabel } from '../models/expertTracks';
import { TBD } from '../services/siteSwitches';

export default function ExpertTrackPicker({
  sessions,
  picked,
  onChange,
  conflictsOn,
  showTimes,
  busy,
  held,
  compact = false,
}: {
  sessions: Session[];
  picked: Set<string>;
  onChange: (next: Set<string>) => void;
  /** summit_settings.schedule_conflicts_on: overlapping tracks can't both be ticked. */
  conflictsOn: boolean;
  /** website_show_session_times: off shows every time as TBD. */
  showTimes: boolean;
  /** The rest of the person's day this list doesn't change (tracks they spectate or manage). */
  busy?: Set<string>;
  /** Tracks they already hold a seat in, which never count as full for them. */
  held?: Set<string>;
  /** The admin dialog's smaller type. */
  compact?: boolean;
}) {
  const [query, setQuery] = useState('');
  const searchId = useId();
  const groups = useMemo(() => trackGroups(sessions, query), [sessions, query]);

  const toggle = (id: string, on: boolean) => {
    const next = new Set(picked);
    if (on) next.add(id); else next.delete(id);
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">Search tracks</label>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tracks or disciplines"
          className={cn('rounded-xl bg-secondary/40 pl-10', compact ? 'h-10 text-sm' : 'h-12 text-[15px]')}
        />
      </div>
      {groups.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {sessions.length === 0 ? 'Loading tracks…' : 'No tracks match that search.'}
        </p>
      ) : groups.map(({ discipline, tracks }) => (
        <fieldset key={discipline.name} className="space-y-1">
          <legend className={cn('mb-1.5 flex items-center gap-2 font-semibold', compact ? 'text-[13px]' : 'text-sm')}>
            <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: discipline.color }} />
            {discipline.label}
          </legend>
          {tracks.map((s) => {
            const checked = picked.has(s.id);
            const block = trackBlock(s, { all: sessions, picked, busy, held, conflictsOn });
            const time = showTimes ? trackTimeLabel(s) ?? TBD : TBD;
            return (
              <label
                key={s.id}
                className={cn(
                  'flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors',
                  checked ? 'border-emerald/50 bg-emerald/5' : 'border-border',
                  block ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-secondary/40',
                )}
              >
                <Checkbox
                  checked={checked}
                  disabled={block != null}
                  onCheckedChange={(v) => toggle(s.id, v === true)}
                  className="mt-0.5"
                  aria-label={s.title}
                />
                <span className="min-w-0 flex-1">
                  <span className={cn('block font-medium', compact ? 'text-sm' : 'text-[15px]')}>{s.title}</span>
                  <span className="block text-[13px] text-muted-foreground">
                    {time}
                    {block && <span className="text-amber-700 dark:text-amber-400"> · {block}</span>}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
      ))}
    </div>
  );
}
