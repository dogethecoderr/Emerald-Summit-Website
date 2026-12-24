import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { LINEUP_PATHS } from '../models/lineup';
import { Button } from '@/components/ui/button';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import '../landing/landing.css';
import { MOCK_SESSIONS } from '../models/sessions';
import { affiliationLabel, isTeamAffiliation, sessionIdsOf, teamTarget, teamTrackDestination } from '../models/teamLinks';
import { contentSource, loadSummitContent, usesSharedBackend, useSummitContent } from '../services/summitContent';

/**
 * A Team bio's track link. It opens the track itself, never a choice between
 * slots: the earliest one with a seat left (Part 1, or Part 2 once Part 1 is
 * full; see teamTrackDestination). Curated keys resolve against the live
 * catalog; exact-track links name their track ids.
 */
export default function TeamTrackPage() {
  const { key = '' } = useParams();
  const { state } = useLocation();
  useSummitContent();
  const target = teamTarget(key);
  const exact = sessionIdsOf(key).length > 0 && isTeamAffiliation(key);
  const label = target?.label ?? (exact && MOCK_SESSIONS.length ? affiliationLabel(key as Parameters<typeof affiliationLabel>[0]) : exact ? 'Track' : 'Track not found');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const returnTo = (state as { teamReturnTo?: string } | null)?.teamReturnTo === '/summit-27/team'
    ? '/summit-27/team' : LINEUP_PATHS.team;

  useEffect(() => {
    if (target?.kind !== 'track' && !exact) return;
    if (attempt === 0 && contentSource() === 'database' && MOCK_SESSIONS.length > 0) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void loadSummitContent()
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [key, attempt, target, exact]);

  if (target?.kind === 'discipline') {
    return <Navigate to={'/disciplines?verse=' + encodeURIComponent(target.discipline)} replace />;
  }
  const destination = (target || exact) && !loading && usesSharedBackend() && contentSource() === 'database'
    ? teamTrackDestination(key, MOCK_SESSIONS) : null;
  if (destination) {
    return <Navigate to={'/sessions/' + encodeURIComponent(destination.id)} replace />;
  }

  const body = (
    <main id="main" className="mx-auto max-w-3xl space-y-5 px-6 py-12">
      <Link to={returnTo} state={{ scrollTo: 'team' }} className="text-sm font-semibold text-emerald underline underline-offset-2">
        Back to Team
      </Link>
      <section className="rounded-2xl border border-border bg-card p-6 text-card-foreground sm:p-8">
        <h1 className="font-display text-2xl font-bold">{label}</h1>
        {loading && (target || exact) ? (
          <p role="status" className="mt-4 text-muted-foreground">Opening track details…</p>
        ) : (
          <>
            <p className="mt-3 text-muted-foreground">Track details are not available right now. Please try again or browse the published tracks.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {(target || exact) && <Button onClick={() => setAttempt((value) => value + 1)}>Try again</Button>}
              <Button asChild variant="outline"><Link to="/disciplines">Explore tracks</Link></Button>
            </div>
          </>
        )}
      </section>
    </main>
  );
  // Reached from the public Team section: keep the landing page's navbar and footer around it.
  return returnTo === LINEUP_PATHS.team ? (
    <div className="lp lp-page">
      <LandingNav />
      <div className="lp-lineup">{body}</div>
      <LandingFooter />
    </div>
  ) : body;
}
