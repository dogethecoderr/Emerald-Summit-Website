// Summit-wide metrics for admins, ported from the app's metrics_screen.dart
// and since split into two tabs: Participants & spectators, and Experts.
// fetch_summit_metrics (admins only) leaves out every test account and its
// sign-ups, and returns names and emails for the rosters (no phones).
// The Participants & spectators tab counts only people signed up for at least
// one track; an account with no track sign-up is not counted there.
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import PageHeader from '../components/PageHeader';
import MetricsRoster from '../components/MetricsRoster';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRequireRole } from '../hooks/useRequireProfile';
import { USER_DISCIPLINES } from '../models/disciplines';
import { MOCK_SESSIONS } from '../models/sessions';
import {
  compareGrades, countBy, crossTab, expertSummary, NO_SCHOOL_LABEL, roster, type RosterEntry, type SummitMetrics,
} from '../models/metrics';
import { fetchSummitMetrics } from '../services/organizer';
import { contentSource, useSummitContent } from '../services/summitContent';
import { useSiteSwitches } from '../services/siteSwitches';
import { BarList, FilterChips, HeatTable, MetricsSection, PieChart, StatTiles } from '../components/MetricsBits';

type View = 'attendees' | 'experts';
/** Which sign-ups the attendee roster and charts look at. */
type Who = 'everyone' | 'participating' | 'spectating';
const NOUN: Record<Who, string> = { everyone: 'people', participating: 'participants', spectating: 'spectators' };

export default function MetricsPage() {
  const { ready, redirect } = useRequireRole(['admin']);
  const [data, setData] = useState<SummitMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const view: View = params.get('view') === 'experts' ? 'experts' : 'attendees';
  useSummitContent();

  const load = useCallback(() => {
    setError(null);
    fetchSummitMetrics().then(setData).catch(() => setError("Couldn't load metrics. Try again."));
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  if (redirect) return <Navigate to={redirect} replace />;
  if (!ready) return <div className="mx-auto max-w-3xl space-y-4 px-6 py-16"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full rounded-2xl" /></div>;

  const attendees = data ? data.registrations.filter((r) => r.type !== 'expert') : [];
  const attendeeCount = new Set(attendees.map((r) => r.userId)).size;
  const expertCount = data ? data.people.filter((p) => p.role === 'expert').length : 0;

  return (
    <AppShell>
      <PageHeader label="Organizer" title="Metrics" />
      <div className="mx-auto max-w-4xl space-y-6">
        {error ? (
          <div className="space-y-2 text-sm"><p role="alert" className="text-destructive">{error}</p><Button variant="outline" size="sm" onClick={load}>Try again</Button></div>
        ) : data == null ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {data.testAccountsExcluded > 0
                ? `${data.testAccountsExcluded} test account${data.testAccountsExcluded === 1 ? ' is' : 's are'} not counted anywhere on this page.`
                : 'Test accounts are not counted anywhere on this page.'}
            </p>
            <Tabs
              value={view}
              onValueChange={(v) => setParams(v === 'experts' ? { view: 'experts' } : {}, { replace: true })}
            >
              <TabsList className="h-auto w-full justify-start sm:w-auto">
                <TabsTrigger value="attendees" className="flex-1 sm:flex-none">Participants &amp; spectators ({attendeeCount})</TabsTrigger>
                <TabsTrigger value="experts" className="flex-1 sm:flex-none">Experts ({expertCount})</TabsTrigger>
              </TabsList>
              <TabsContent value="attendees" className="mt-6">
                <Attendees data={data} />
              </TabsContent>
              <TabsContent value="experts" className="mt-6">
                <Experts data={data} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Attendees({ data }: { data: SummitMetrics }) {
  const [who, setWho] = useState<Who>('everyone');
  const { showTimes } = useSiteSwitches();
  // Experts serving in a track are on the Experts tab, not here.
  const allRegs = data.registrations.filter((r) => r.type !== 'expert');
  const ids = (type?: 'participant' | 'spectator') => new Set(allRegs.filter((r) => !type || r.type === type).map((r) => r.userId));
  const signedUp = ids();
  const participating = ids('participant');
  const spectating = ids('spectator');
  const allPeople = data.people.filter((p) => signedUp.has(p.id));
  const schools = new Set(allPeople.map((p) => p.school).filter((s) => s !== NO_SCHOOL_LABEL));

  // The chips pick who the roster and charts show. The roster lists each
  // person's whole day; the charts count only the chosen kind of sign-up.
  const regs = who === 'everyone' ? allRegs : allRegs.filter((r) => r.type === (who === 'participating' ? 'participant' : 'spectator'));
  const chosen = who === 'everyone' ? signedUp : who === 'participating' ? participating : spectating;
  const people = allPeople.filter((p) => chosen.has(p.id));
  const entries = roster(people, allRegs);
  const byId = new Map(people.map((p) => [p.id, p]));
  const grades = [...new Set(people.map((p) => p.grade))].sort(compareGrades);
  const titles = new Map(MOCK_SESSIONS.map((s) => [s.id, s.title]));
  const noun = NOUN[who];
  const none = `No ${noun} have signed up for a track yet.`;
  // With one school, a school-by-X grid is the same numbers as the bar list
  // below it, so it only shows once a second school has signed up.
  const manySchools = new Set(people.map((p) => p.school)).size > 1;
  const headCount = `${people.length} ${people.length === 1 ? 'person' : noun}`;
  // The three totals the charts below add up to (see HowNumbersAddUp).
  const byDiscipline = countBy(regs.map((r) => [r.disciplineName, r.userId]));
  const pairs = byDiscipline.reduce((sum, [, n]) => sum + n, 0);
  const signUps = new Set(regs.map((r) => `${r.userId}\u0000${r.sessionId}`)).size;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <StatTiles stats={[
          ['Signed up for a track', String(signedUp.size), 'People in at least one track'],
          ['Participating', String(participating.size), 'In at least one track as a participant'],
          ['Spectating', String(spectating.size), 'In at least one track as a spectator'],
          ['Schools', String(schools.size), 'Schools those people picked'],
        ]} />
        <p className="text-xs text-muted-foreground">
          Each person counts once, however many tracks they are in. Someone who participates in one track and spectates another counts under both.
        </p>
      </div>

      <NotInATrack data={data} showTimes={showTimes} />

      <FilterChips<Who>
        options={[
          ['everyone', `Everyone (${signedUp.size})`],
          ['participating', `Participating (${participating.size})`],
          ['spectating', `Spectating (${spectating.size})`],
        ]}
        selected={who}
        onSelect={setWho}
      />

      <MetricsSection title="Who is signed up">
        <p className="-mt-2 text-xs text-muted-foreground">Tap a name to see their schedule.</p>
        <MetricsRoster entries={entries} emptyText={none} noun={noun} showTimes={showTimes} />
      </MetricsSection>

      <HowNumbersAddUp people={people.length} pairs={pairs} signUps={signUps} noun={noun} />

      <MetricsSection title="Most popular tracks">
        <p className="-mt-2 text-xs text-muted-foreground">
          People in each track. These add up to the {signUps} track sign-ups, not the {headCount}: someone in three tracks counts under all three. Percentages are out of the {headCount}.
        </p>
        <BarList
          rows={countBy(regs.map((r) => [titles.get(r.sessionId) ?? 'A track that was removed', r.userId]))}
          total={people.length}
          emptyText={none}
        />
      </MetricsSection>
      <MetricsSection title="People by school">
        <p className="-mt-2 text-xs text-muted-foreground">People in at least one track, by the school they picked. Each person counts once, so this adds up to the {headCount}.</p>
        <PieChart
          rows={countBy(people.map((p) => [p.school, p.id]), { last: NO_SCHOOL_LABEL })}
          total={people.length}
          emptyText={none}
          mutedLabel={NO_SCHOOL_LABEL}
        />
      </MetricsSection>
      <MetricsSection title="Interest by discipline">
        <p className="-mt-2 text-xs text-muted-foreground">
          People in at least one track in each discipline. These add up to the {pairs} person-and-discipline pairs, not the {headCount}: someone in two TechVerse tracks counts once under TechVerse, but someone in a TechVerse track and a BioSphere track counts under both. Percentages are out of the {headCount}.
        </p>
        <BarList rows={byDiscipline} total={people.length} emptyText={none} />
      </MetricsSection>
      {manySchools && (
        <MetricsSection title="Disciplines by school">
          <p className="-mt-2 text-xs text-muted-foreground">
            The same counts split by school. A row total counts each person once, so it can be less than its cells added up.
          </p>
          <HeatTable
            table={crossTab(regs.map((r) => [byId.get(r.userId)?.school ?? NO_SCHOOL_LABEL, r.disciplineName, r.userId]), USER_DISCIPLINES.map((d) => d.label), NO_SCHOOL_LABEL)}
            cornerLabel="School"
            emptyText={none}
          />
        </MetricsSection>
      )}
      {manySchools && (
        <MetricsSection title="Grades by school">
          <p className="-mt-2 text-xs text-muted-foreground">People in at least one track, by school and grade.</p>
          <HeatTable table={crossTab(people.map((p) => [p.school, p.grade, p.id]), grades, NO_SCHOOL_LABEL)} cornerLabel="School" emptyText={none} />
        </MetricsSection>
      )}
      <MetricsSection title="People by grade">
        <p className="-mt-2 text-xs text-muted-foreground">People in at least one track, by grade. Each person counts once, so this adds up to the {headCount}.</p>
        <BarList rows={countBy(people.map((p) => [p.grade, p.id]), { compare: compareGrades })} total={people.length} emptyText={none} />
      </MetricsSection>
    </div>
  );
}

/** The three totals on this tab, side by side, so 7, 10 and 15 are not read as three head counts. */
function HowNumbersAddUp({ people, pairs, signUps, noun }: { people: number; pairs: number; signUps: number; noun: string }) {
  const rows: [number, string, string][] = [
    [people, people === 1 ? 'person' : noun,
      'Each person counts once, however many tracks they are in. People by school and People by grade add up to this.'],
    [pairs, `person-and-discipline pair${pairs === 1 ? '' : 's'}`,
      'Someone with tracks in TechVerse and BioSphere counts once in each. Two TechVerse tracks still count once under TechVerse. Interest by discipline adds up to this.'],
    [signUps, `track sign-up${signUps === 1 ? '' : 's'}`,
      'One for each person in each track, so someone in three tracks counts three times. Most popular tracks adds up to this.'],
  ];
  return (
    <section aria-labelledby="how-numbers" className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
      <h3 id="how-numbers" className="font-semibold">How the numbers add up</h3>
      <dl className="space-y-3">
        {rows.map(([n, label, why]) => (
          <div key={label} className="flex gap-4">
            <dt className="w-12 shrink-0 text-right font-display text-2xl font-bold tabular-nums">{n}</dt>
            <dd className="min-w-0 text-sm">
              <span className="font-semibold">{label}</span>
              <span className="block text-muted-foreground">{why}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The account roles this tab is about. Volunteers and organizers sign up for other reasons. */
const ATTENDEE_ROLES: [role: string, label: string][] = [['participant', 'Participant'], ['parentSpectator', 'Spectator']];

/** Accounts that finished sign-up as a participant or spectator but are in no track. */
function NotInATrack({ data, showTimes }: { data: SummitMetrics; showTimes: boolean }) {
  const [showList, setShowList] = useState(false);
  const inATrack = new Set(data.registrations.map((r) => r.userId));
  const roles = ATTENDEE_ROLES.map(([role, label]) => {
    const accounts = data.people.filter((p) => p.role === role);
    return { label, total: accounts.length, idle: accounts.filter((p) => !inATrack.has(p.id)) };
  });
  const idle = roles.flatMap((r) => r.idle);
  return (
    <MetricsSection title="Signed up for the Summit, but not in a track">
      <p className="-mt-2 text-xs text-muted-foreground">
        Accounts that finished sign-up as a participant or spectator but are not in any track yet. They are not counted anywhere else on this tab.
      </p>
      <StatTiles stats={roles.map(({ label, total, idle: none }) => [
        `${label} accounts in no track`,
        String(none.length),
        `Of ${total} ${label.toLowerCase()} account${total === 1 ? '' : 's'}`,
      ])} />
      {idle.length > 0 && (
        <>
          <button type="button" onClick={() => setShowList((v) => !v)} aria-expanded={showList} className="text-sm font-medium text-emerald hover:underline">
            {showList ? 'Hide who' : `Show who (${idle.length})`}
          </button>
          {showList && (
            <MetricsRoster
              entries={roster(idle, [], { includeUnregistered: true })}
              emptyText="Everyone is in a track."
              noun="people"
              showTimes={showTimes}
            />
          )}
        </>
      )}
    </MetricsSection>
  );
}

function ExpertBadge({ entry }: { entry: RosterEntry }) {
  const stage = entry.person.expertStage;
  if (stage === 'verified') return <span className="rounded-full bg-emerald/15 px-2 py-0.5 text-[11px] font-semibold text-emerald">Verified</span>;
  if (stage === 'not_verified') return <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">Not verified</span>;
  return <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">No BeAMentor yet</span>;
}

function Experts({ data }: { data: SummitMetrics }) {
  const { showTimes } = useSiteSwitches();
  // Keynotes have no experts. The bundled sample sessions are not real tracks.
  const sessions = contentSource() === 'database' ? MOCK_SESSIONS.filter((s) => s.track !== 'keynote') : null;
  const e = expertSummary(data, sessions?.map((s) => s.id) ?? []);
  const uncovered = sessions?.filter((s) => e.sessionsWithoutExpert.includes(s.id)) ?? [];
  const expertRegs = data.registrations.filter((r) => r.type === 'expert');
  const serving = new Set(expertRegs.map((r) => r.userId));
  const experts = data.people.filter((p) => p.role === 'expert' || serving.has(p.id));
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <StatTiles stats={[
          ['Expert accounts', String(e.accounts), 'Signed up as an expert'],
          ['Verified', String(e.verified), 'Profile checked by an organizer'],
          ['Not verified', String(e.notVerified), 'Ticked BeAMentor, waiting for an organizer'],
          ['Serving in a track', String(e.serving), 'Experts in at least one track'],
          ['Not in a track yet', String(data.people.filter((p) => p.role === 'expert' && !serving.has(p.id)).length), 'Expert accounts serving in no track'],
          ['Tracks with no expert', sessions == null ? '–' : String(uncovered.length), 'Keynotes are not counted'],
        ]} />
        {e.notVerified > 0 && (
          <p className="text-sm">
            <Link to="/admin/experts" className="font-medium text-emerald hover:underline">Verify experts</Link>
          </p>
        )}
      </div>
      <MetricsSection title="Experts">
        <p className="-mt-2 text-xs text-muted-foreground">Every expert account. Tap a name to see the tracks they serve in.</p>
        <MetricsRoster
          entries={roster(experts, expertRegs, { includeUnregistered: true })}
          emptyText="No experts have signed up yet."
          noun="experts"
          badge={(entry) => <ExpertBadge entry={entry} />}
          showTimes={showTimes}
        />
      </MetricsSection>
      <MetricsSection title="Experts by discipline">
        <p className="-mt-2 text-xs text-muted-foreground">Experts serving in at least one track in each. Someone serving in two Tech tracks counts once.</p>
        <BarList rows={e.byDiscipline} total={e.serving} emptyText="No experts have signed up to serve in a track yet." />
      </MetricsSection>
      {uncovered.length > 0 && (
        <MetricsSection title="Tracks with no expert yet">
          <ul className="divide-y divide-border rounded-2xl border border-border text-sm">
            {uncovered.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 px-3 py-2">
                <Link to={`/sessions/${s.id}`} className="min-w-0 truncate hover:underline">{s.title}</Link>
                <span className="shrink-0 text-muted-foreground">{s.disciplineName ?? s.track}</span>
              </li>
            ))}
          </ul>
        </MetricsSection>
      )}
    </div>
  );
}
