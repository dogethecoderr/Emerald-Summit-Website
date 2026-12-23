// Past Summits (PAST_SUMMITS_PATH, a test page nothing links to yet): Emerald High
// built in 3D as you scroll (src/landing/campusScene.ts), with each Summit in the
// year it happened. Words, dates and photos are in src/models/pastSummits.ts.
// The sky follows the theme button and the clock (src/landing/skyTime.ts); the
// page's own cards stay on night colors.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import { ArrowRight } from '@/components/icons';
import { CAMPUS_STORY, PAST_SUMMITS_PATH, YOUR_STORY, type CampusStory } from '../models/pastSummits';
import { SUMMIT_DATE_LABEL, VENUE } from '../models/summitFacts';
import { usePageMeta } from '../lib/pageMeta';
import { reducedMotion } from '../components/verse/useCircleReveal';
import StoryViewer, { type Story } from '../landing/StoryViewer';
import type { CampusScene, CampusStop } from '../landing/campusScene';
import { useSkyTime } from '../landing/skyTime';
import '../landing/landing.css';
import '../landing/pastSummits.css';

function CampusBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CampusScene | null>(null);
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
    let scene: CampusScene | null = null;
    let cancelled = false;
    let stops: Record<CampusStop, number> | null = null;
    // The scene reaches a stop just as that stop's card is centred on the screen,
    // or on narrow screens low on it, with the campus showing above.
    const onScroll = () => {
      if (!scene || !stops) return;
      const mid = window.innerHeight * (window.innerWidth < 900 ? 0.68 : 0.5);
      const marks = [...document.querySelectorAll<HTMLElement>('[data-campus-stop]')].map((m) => {
        const r = m.getBoundingClientRect();
        return { y: r.top + r.height / 2 - mid, at: stops![m.dataset.campusStop as CampusStop] };
      });
      const next = marks.findIndex((m) => m.y > 0);
      if (next === 0) return scene.setProgress(marks[0].at);
      if (next < 0) return scene.setProgress(1);
      const a = marks[next - 1];
      const b = marks[next];
      scene.setProgress(a.at + ((b.at - a.at) * -a.y) / (b.y - a.y));
    };
    import('../landing/campusScene')
      .then(({ createCampusScene, CAMPUS_STOPS }) => {
        if (cancelled) return;
        stops = CAMPUS_STOPS;
        scene = sceneRef.current = createCampusScene(el, reducedMotion(), skyRef.current);
        if (!scene) return;
        el.dataset.ready = '';
        onScroll();
      })
      .catch(() => {
        // three.js failed to load: the still picture behind the canvas stays.
      });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      scene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  return (
    <div className="ps-backdrop" aria-hidden>
      <canvas ref={canvas} />
    </div>
  );
}

/** Covers, one per story; each opens full screen and plays on into the next. */
function Stories({ stories, year }: { stories: Story[]; year: string }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className="ps-stories" aria-label={`Stories from ${year}`}>
        {stories.map(({ label, slides }, n) => (
          <li key={label}>
            <button type="button" onClick={() => setOpen(n)} aria-label={`${label}: story with ${slides.length} photos`}>
              <img src={slides[0].photo.src} alt="" width={slides[0].photo.width} height={slides[0].photo.height} style={{ objectPosition: slides[0].focus }} loading="lazy" />
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <StoryViewer stories={stories} start={open} title={year} onClose={() => setOpen(null)} />}
    </>
  );
}

function YourStory() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="ps-you" onClick={() => setOpen(true)}>
        <span className="ps-you__ring" aria-hidden>
          You
        </span>
        <span>
          <strong>See your Summit story</strong>
          What January could look like, with you in it
        </span>
      </button>
      {open && <StoryViewer stories={[YOUR_STORY]} start={0} title="at Summit ’27, in photos from ’25" onClose={() => setOpen(false)} />}
    </>
  );
}

function Stop({ s }: { s: CampusStory }) {
  return (
    <li>
      <article className={`ps-card${s.summit ? ' ps-card--summit' : ''}`} data-campus-stop={s.stop}>
        <p className="ps-card__when">{s.when}</p>
        <h2>{s.title}</h2>
        <p className="ps-card__text">{s.text}</p>
        {s.summit && (
          <>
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
            {s.summit.better && (
              <div className="ps-better">
                <h3>What got better</h3>
                <ul>
                  {s.summit.better.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            )}
            {s.summit.stories && <Stories stories={s.summit.stories} year={s.title} />}
          </>
        )}
      </article>
    </li>
  );
}

export default function PastSummitsPage() {
  usePageMeta({
    title: 'Past Summits — Emerald Summit',
    description: 'Emerald High and its Summit grew up together. See the campus go up in 3D, with Summit ’25 and Summit ’26 in the years they happened.',
    path: PAST_SUMMITS_PATH,
  });
  // A test page for now: keep it out of search, and take the tag away on leaving.
  useEffect(() => {
    const tag = document.createElement('meta');
    tag.name = 'robots';
    tag.content = 'noindex, nofollow';
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);

  return (
    <div className="lp lp-page lp-night ps">
      <CampusBackdrop />
      <LandingNav overlay />
      <main id="main">
        <section className="ps-hero" data-campus-stop="start" aria-labelledby="past-title">
          <div className="container">
            <h1 id="past-title">The Summit grew up with its school</h1>
            <p>Two Summits so far, each on a campus that wasn’t finished yet. Scroll to build it.</p>
          </div>
        </section>
        <ol className="container ps-story">
          {CAMPUS_STORY.map((s) => (
            <Stop key={s.stop} s={s} />
          ))}
        </ol>
        <section className="ps-next" aria-labelledby="past-next">
          <div className="container">
            <div className="ps-card ps-card--summit" data-campus-stop="summit27">
              <p className="ps-card__when">{SUMMIT_DATE_LABEL}</p>
              <h2 id="past-next">Emerald Summit ’27 is yours</h2>
              <p className="ps-card__text">Bring an idea, a project or just questions to {VENUE}.</p>
              <YourStory />
              <Link to="/home" className="lp-btn">
                Save your spot <ArrowRight aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
