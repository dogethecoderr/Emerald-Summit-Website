// The public keynote page (/keynote): this year's speaker over a 3D Golden Gate
// Bridge (src/landing/bridgeScene.ts) that the page's scroll crosses, from
// pre-dawn to sunrise. Words and facts are in src/models/keynote.ts. Always on
// night colors, whatever the site's theme, because the scene is.
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import { ArrowRight } from '@/components/icons';
import { KEYNOTE, KEYNOTE_PATH, KEYNOTE_STORY, KEYNOTE_WORK } from '../models/keynote';
import { SUMMIT_DATE_LABEL, VENUE } from '../models/summitFacts';
import { cn } from '@/lib/utils';
import { usePageMeta, useJsonLd } from '../lib/pageMeta';
import { reducedMotion } from '../components/verse/useCircleReveal';
import type { BridgeScene } from '../landing/bridgeScene';
import '../landing/landing.css';
import '../landing/keynote.css';

function BridgeBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);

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
        scene = createBridgeScene(el, reducedMotion());
        if (!scene) return;
        el.dataset.ready = '';
        onScroll();
      })
      .catch(() => {
        // three.js failed to load: the still picture behind the canvas stays.
      });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', onScroll);
      scene?.dispose();
    };
  }, []);

  return (
    <div className="kn-backdrop" aria-hidden>
      <canvas ref={canvas} />
    </div>
  );
}

export default function KeynotePage() {
  usePageMeta({
    title: `${KEYNOTE.name}, Keynote Speaker — Emerald Summit 2027`,
    description: `${KEYNOTE.name}, 2015 NBA champion, philanthropist and storyteller, opens Emerald Summit on ${SUMMIT_DATE_LABEL} at ${VENUE}. Free to attend.`,
    path: KEYNOTE_PATH,
  });
  useJsonLd([
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Emerald Summit', item: 'https://emerald-summit.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'Keynote', item: `https://emerald-summit.vercel.app${KEYNOTE_PATH}` },
      ],
    },
  ]);

  return (
    <div className="lp lp-page lp-night kn">
      <BridgeBackdrop />
      <LandingNav overlay />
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
                {SUMMIT_DATE_LABEL}, {KEYNOTE.time}
                <br />
                {VENUE}
              </p>
              <Link to="/home" className="lp-btn">
                Save your spot <ArrowRight aria-hidden />
              </Link>
            </div>
            <img className="kn-arch" src={KEYNOTE.portrait} alt={`Portrait of ${KEYNOTE.name}`} width={412} height={470} />
          </div>
        </section>

        <section className="kn-message" aria-label="His message">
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
                <div className={cn('kn-story__stop', s.photos && 'kn-story__stop--photos')}>
                  {s.photos && (
                    <div className="kn-story__photos">
                      {s.photos.map((p) => (
                        <img key={p.src} src={p.src} alt={p.alt} loading="lazy" />
                      ))}
                    </div>
                  )}
                  <div className="kn-story__words">
                    <p className="kn-story__mark">{s.mark}</p>
                    <h3>{s.title}</h3>
                    <p className="kn-story__text">{s.text}</p>
                  </div>
                </div>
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
                    {SUMMIT_DATE_LABEL}, {KEYNOTE.time}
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
                <Link to="/home" className="lp-btn">
                  Save your spot <ArrowRight aria-hidden />
                </Link>
              </div>
            </div>
            <a className="kn-flyer" href={KEYNOTE.flyer} target="_blank" rel="noopener noreferrer" aria-label="Open the keynote flyer full size">
              <img src={KEYNOTE.flyer} alt={`Emerald Summit ’27 flyer welcoming ${KEYNOTE.name}`} width={1290} height={1714} loading="lazy" />
            </a>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
