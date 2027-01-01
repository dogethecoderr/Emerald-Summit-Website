// The keynote page (public since Dec 30, 2026): this year's speaker over a 3D Golden Gate
// Bridge (src/landing/bridgeScene.ts) that the page's scroll crosses.
// Words and facts are in src/models/keynote.ts. The sky follows the theme button
// and the clock (src/landing/skyTime.ts); the page's own panels stay navy.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import { ChevronDown } from '@/components/icons';
import { KEYNOTE, KEYNOTE_PATH, KEYNOTE_STORY, KEYNOTE_WORK } from '../models/keynote';
import { SUMMIT_DATE_LABEL, VENUE } from '../models/summitFacts';
import { keynoteTime } from '../models/summitDay';
import { useSummitContent } from '../services/summitContent';
import { usePageMeta } from '../lib/pageMeta';
import { opened, settled, useAppTicks, useInApp } from '../lib/inApp';
import { reducedMotion } from '../components/verse/useCircleReveal';
import type { BridgeScene } from '../landing/bridgeScene';
import { useSkyTime } from '../landing/skyTime';
import SpotButton from '../landing/SpotButton';
import '../landing/landing.css';
import '../landing/keynote.css';
import '../landing/inApp.css';

function BridgeBackdrop({ onShown }: { onShown: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<BridgeScene | null>(null);
  const skyTime = useSkyTime();
  const skyRef = useRef(skyTime);
  useEffect(() => {
    skyRef.current = skyTime;
    sceneRef.current?.setTime(skyTime);
  }, [skyTime]);

  useEffect(() => {
    const el = canvas.current;
    // jsdom has no WebGL, so tests never load three.js.
    if (!el || /jsdom/i.test(navigator.userAgent)) return;
    let scene: BridgeScene | null = null;
    let cancelled = false;
    // The crossing ends, sun fully up, just before the solid sections cover it.
    const onScroll = () => {
      const end = document.getElementById('keynote-work')?.closest('section')?.offsetTop ?? 0;
      scene?.setProgress(window.scrollY / Math.max(1, end - window.innerHeight * 0.5));
    };
    import('../landing/bridgeScene')
      .then(({ createBridgeScene }) => {
        if (cancelled) return;
        scene = sceneRef.current = createBridgeScene(el, reducedMotion(), skyRef.current);
        if (!scene) return onShown();
        el.dataset.ready = '';
        onScroll();
        onShown();
      })
      .catch(() => {
        // three.js failed to load: the still picture behind the canvas stays.
        if (!cancelled) onShown();
      });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', onScroll);
      scene?.dispose();
      sceneRef.current = null;
    };
  }, [onShown]);

  return (
    <div className="kn-backdrop" aria-hidden>
      <canvas ref={canvas} />
    </div>
  );
}

export default function KeynotePage() {
  useSummitContent();
  const inApp = useInApp();
  const [shown, setShown] = useState(false);
  const onShown = useCallback(async () => {
    if (!inApp) return;
    await settled(KEYNOTE.portrait);
    await opened();
    setShown(true);
  }, [inApp]);
  useAppTicks(inApp != null, '.kn-message, .kn-story li, .kn-panel');
  const time = keynoteTime().replace(' ', '\u00a0');
  const when = time ? `${SUMMIT_DATE_LABEL}, ${time}` : SUMMIT_DATE_LABEL;
  usePageMeta({
    title: `${KEYNOTE.name}, Keynote Speaker — Emerald Summit 2027`,
    description: `${KEYNOTE.name}, 2015 NBA champion, philanthropist and mentor, opens Emerald Summit on ${SUMMIT_DATE_LABEL} at ${VENUE}. Free to attend.`,
    path: KEYNOTE_PATH,
  });

  return (
    <div
      className={`lp lp-page lp-night kn${inApp ? ' in-app' : ''}`}
      data-shown={shown || undefined}
      style={inApp ? ({ '--app-top': `${inApp.top}px`, '--app-bottom': `${inApp.bottom}px` } as CSSProperties) : undefined}
    >
      <BridgeBackdrop onShown={onShown} />
      {!inApp && <LandingNav overlay />}
      <main id="main">
        <section id="keynote" className="kn-hero" aria-labelledby="keynote-name">
          <div className="container kn-hero__inner">
            <div className="kn-hero__words">
              <p className="kn-hero__welcome">Emerald Summit ’27 keynote speaker</p>
              <h1 id="keynote-name">
                {KEYNOTE.name.split(' ').map((word) => (
                  <span key={word}>{word} </span>
                ))}
              </h1>
              <ul className="kn-roles">
                {KEYNOTE.roles.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <p className="kn-hero__when">
                {when}
                <br />
                {VENUE}
              </p>
              <SpotButton />
            </div>
            <img className="kn-arch" src={KEYNOTE.portrait} alt={`Portrait of ${KEYNOTE.name}`} width={412} height={470} />
            {/* The landing page's cue (landing.css): the first screen looks finished, so this says there is more. */}
            <div className="lp-hero__more">
              <button type="button" onClick={() => document.getElementById('keynote-message')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' })}>
                Scroll to learn more
                <ChevronDown aria-hidden />
              </button>
            </div>
          </div>
        </section>

        <section id="keynote-message" className="kn-message" aria-label="His message">
          <blockquote className="container">
            <p>{KEYNOTE.message}</p>
          </blockquote>
        </section>

        <section aria-labelledby="keynote-story">
          <h2 id="keynote-story" className="visually-hidden">
            His story
          </h2>
          <ol className="container kn-story">
            {KEYNOTE_STORY.map((s) => (
              <li key={s.mark}>
                <div className="kn-story__stop">
                  <p className="kn-story__mark">{s.mark}</p>
                  <h3>{s.title}</h3>
                  <p className="kn-story__text">{s.text}</p>
                </div>
                {s.photos && (
                  <div className="kn-story__photos">
                    {s.photos.map((p) => (
                      <img key={p.src} src={p.src} alt={p.alt} loading="lazy" />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="kn-panel" aria-labelledby="keynote-work">
          <div className="container kn-work">
            <h2 id="keynote-work">What he brings to the Summit</h2>
            <dl>
              {KEYNOTE_WORK.map((w) => (
                <div key={w.title}>
                  <dt>{w.title}</dt>
                  <dd>{w.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="kn-panel kn-panel--last" aria-labelledby="keynote-attend">
          <div className="container kn-attend">
            <div>
              <h2 id="keynote-attend">Be there when he opens the day</h2>
              <dl className="kn-facts">
                <div>
                  <dt>When</dt>
                  <dd>
                    {when}
                  </dd>
                </div>
                <div>
                  <dt>Where</dt>
                  <dd>{VENUE}</dd>
                </div>
                <div>
                  <dt>Cost</dt>
                  <dd>Free for students, families and curious minds of all ages</dd>
                </div>
              </dl>
              <div className="kn-actions">
                <SpotButton />
              </div>
            </div>
            <a className="kn-flyer" href={KEYNOTE.flyer} target="_blank" rel="noopener noreferrer" aria-label="Open the keynote flyer full size">
              <img src={KEYNOTE.flyer} alt={`Emerald Summit ’27 flyer welcoming ${KEYNOTE.name}`} width={1236} height={1600} loading="lazy" />
            </a>
          </div>
        </section>
      </main>
      {!inApp && <LandingFooter />}
    </div>
  );
}
