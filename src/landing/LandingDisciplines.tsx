import { Suspense } from 'react';
import { lazyPage } from '../lib/staleBuild';

// The app's explorer brings the discipline worlds and the track page with it,
// so it loads after the landing page's first paint instead of in its bundle.
const DisciplinesExplorer = lazyPage(() => import('../components/verse/DisciplinesExplorer'));

/**
 * The landing page's Disciplines section: the app's own Disciplines tab
 * (panels and calendar), open to everyone. Visitors open any discipline or
 * track without signing in; "Add to my day" asks them to sign up first and
 * brings them back to that track when they are done.
 */
export default function LandingDisciplines() {
  return (
    <section id="disciplines" className="lp-section lp-disciplines" aria-labelledby="disciplines-title">
      <div className="container">
        <Suspense
          fallback={
            <>
              <Intro sub="Every track at the Summit lives in one of six disciplines. Open one to see its tracks." />
              <div className="h-[min(76svh,720px)] min-h-[520px] rounded-[22px] bg-[var(--color-paper-2)]" aria-hidden />
            </>
          }
        >
          <DisciplinesExplorer header={({ sub, toggle }) => <Intro sub={sub}>{toggle}</Intro>} />
        </Suspense>
      </div>
    </section>
  );
}

function Intro({ sub, children }: { sub: string; children?: React.ReactNode }) {
  return (
    <div className="lp-head lp-head--row">
      <div>
        <h2 id="disciplines-title">Disciplines</h2>
        <p className="lead">{sub}</p>
      </div>
      {children}
    </div>
  );
}
