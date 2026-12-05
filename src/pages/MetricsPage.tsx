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

      <MetricsSection title="Most popular tracks">
        <p className="-mt-2 text-xs text-muted-foreground">
          People in each track. Someone in three tracks counts under all three, so these add up to more than the {headCount} signed up. Percentages are out of those {headCount}.
        </p>
        <BarList
          rows={countBy(regs.map((r) => [titles.get(r.sessionId) ?? 'A track that was removed', r.userId]))}
          total={people.length}
          emptyText={none}
        />
      </MetricsSection>
      <MetricsSection title="People by school">
        <p className="-mt-2 text-xs text-muted-foreground">People in at least one track, by the school they picked.</p>
        <PieChart
          rows={countBy(people.map((p) => [p.school, p.id]), { last: NO_SCHOOL_LABEL })}
          total={people.length}
          emptyText={none}
          mutedLabel={NO_SCHOOL_LABEL}
        />
      </MetricsSection>
      <MetricsSection title="Interest by discipline">
        <p className="-mt-2 text-xs text-muted-foreground">
          People in at least one track in each discipline. Someone in two TechVerse tracks counts once under TechVerse, but someone in a TechVerse track and a BioSphere track counts under both, so these can add up to more than the {headCount} signed up. Percentages are out of those {headCount}.
        </p>
        <BarList rows={countBy(regs.map((r) => [r.disciplineName, r.userId]))} total={people.length} emptyText={none} />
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
        <p className="-mt-2 text-xs text-muted-foreground">People in at least one track, by grade.</p>
        <BarList rows={countBy(people.map((p) => [p.grade, p.id]), { compare: compareGrades })} total={people.length} emptyText={none} />
      </MetricsSection>
    </div>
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
          ['Verified', String(e.verified), 'Checked by an organizer'],
          ['Not verified', String(e.notVerified), 'Ticked BeAMentor, waiting for an organizer'],
          ['Serving in a track', String(e.serving), 'Experts in at least one track'],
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
