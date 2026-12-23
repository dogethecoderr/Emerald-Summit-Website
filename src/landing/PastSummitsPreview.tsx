import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from '@/components/icons';
import { CAMPUS_STORY, PAST_SUMMITS_PATH } from '../models/pastSummits';
import CampusCanvas, { type CampusStops } from './CampusCanvas';

const SUMMITS = CAMPUS_STORY.flatMap((s) => (s.summit ? [{ ...s, summit: s.summit }] : []));

/** The landing page's past years: pick one and the 3D campus builds up to how it stood that day. */
export default function PastSummitsPreview() {
  const panel = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [stop, setStop] = useState(SUMMITS[0].stop);
  const s = SUMMITS.find((x) => x.stop === stop)!;

  // three.js loads as the section comes near; building waits until it is on screen.
  useEffect(() => {
    if (!panel.current || typeof IntersectionObserver === 'undefined') return;
    const load = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '600px 0px' });
    const start = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.4 });
    load.observe(panel.current);
    start.observe(panel.current);
    return () => {
      load.disconnect();
      start.disconnect();
    };
  }, []);
  const progressAt = useCallback((stops: CampusStops) => (seen ? stops[stop] : null), [seen, stop]);

  return (
    <section className="lp-section lp-section--tight lp-ruled" aria-labelledby="past-title">
      <div className="container">
        <div className="lp-head">
          <h2 id="past-title">What did the previous years look like?</h2>
        </div>
        <div ref={panel} className="lp-night lp-past">
          {near ? <CampusCanvas className="lp-past__campus" progressAt={progressAt} pace={1.3} /> : <div className="ps-campus lp-past__campus" />}
          <div className="ps-card lp-past__card">
            <div className="lp-past__years" role="group" aria-label="Pick a Summit">
              {SUMMITS.map((x) => (
                <button key={x.stop} type="button" aria-pressed={x.stop === stop} onClick={() => setStop(x.stop)}>
                  {x.title.replace('Emerald ', '')}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              <p className="ps-card__when">{s.when}</p>
              <p className="ps-card__text">{s.text}</p>
              <dl className="ps-facts">
                {s.summit.facts.map(([n, label]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{n}</dd>
                  </div>
                ))}
              </dl>
              <p className="ps-card__keynote">
                <strong>Keynote</strong> {s.summit.keynote}
              </p>
            </div>
            <Link to={PAST_SUMMITS_PATH} className="lp-btn">
              See photos and the full story <ArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
