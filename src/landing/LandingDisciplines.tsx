import { Suspense } from 'react';
import { lazyPage } from '../lib/staleBuild';
import { CALENDAR_ID } from './shortLinks';
import HowTheSummitWorks from '../components/HowTheSummitWorks';

// The app's explorer brings the discipline worlds and the track page with it,
// so it loads after the landing page's first paint instead of in its bundle.
const DisciplinesExplorer = lazyPage(() => import('../components/verse/DisciplinesExplorer'));

/**
 * The landing page's Disciplines section: the app's own Disciplines tab
 * (panels and calendar), open to everyone. Visitors open any discipline or
 * track without signing in; "Add to my day" asks them to sign up first and
 * brings them back to that track when they are done. Above the heading, a
 * diagram says how disciplines, tracks and your own schedule fit together.
 */
export default function LandingDisciplines() {
  return (
    <section id="disciplines" className="lp-section lp-disciplines" aria-labelledby="disciplines-title">
      <div className="container">
        <HowTheSummitWorks audience="visitor" className="lp-how" />
        <Suspense
          fallback={
            <>
              <Intro sub="Every track at the Summit lives in one of six disciplines. Open one to see its tracks." />
              <div className="h-[min(76svh,720px)] min-h-[520px] rounded-[22px] bg-[var(--color-paper-2)]" aria-hidden />
            </>
          }
        >
          <DisciplinesExplorer header={({ sub }) => <Intro sub={sub} />} />
        </Suspense>
      </div>
    </section>
  );
}

/** The heading, and the line that goes with the panels under it. */
function Intro({ sub }: { sub: string }) {
  return (
    <div id={CALENDAR_ID} className="lp-head">
      <h2 id="disciplines-title">Disciplines</h2>
      <p className="lead">{sub}</p>
    </div>
  );
}
