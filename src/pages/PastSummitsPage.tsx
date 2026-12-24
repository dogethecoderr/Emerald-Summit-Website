// Past Summits (PAST_SUMMITS_PATH, opened from the nav's Summit '27 menu and the landing page's previous-years section): Emerald High
// built in 3D as you scroll (src/landing/campusScene.ts), with each Summit in the
// year it happened. Words, dates and photos are in src/models/pastSummits.ts.
// The sky follows the theme button and the clock (src/landing/skyTime.ts); the
// page's own cards stay on night colors.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import { ArrowRight } from '@/components/icons';
import { CAMPUS_STORY, PAST_SUMMITS_PATH, NEXT_STORY, type CampusStory } from '../models/pastSummits';
import { SUMMIT_DATE_LABEL, VENUE } from '../models/summitFacts';
import { usePageMeta } from '../lib/pageMeta';
import StoryViewer, { type Story } from '../landing/StoryViewer';
import CampusCanvas, { type CampusStops } from '../landing/CampusCanvas';
import type { CampusStop } from '../landing/campusScene';
import '../landing/landing.css';
import '../landing/pastSummits.css';

/**
 * The scene reaches a stop just as that stop's card is centred on the screen,
 * or on narrow screens low on it, with the campus showing above.
 */
const progressAt = (stops: CampusStops) => {
  const mid = window.innerHeight * (window.innerWidth < 900 ? 0.68 : 0.5);
  const marks = [...document.querySelectorAll<HTMLElement>('[data-campus-stop]')].map((m) => {
    const r = m.getBoundingClientRect();
    return { y: r.top + r.height / 2 - mid, at: stops[m.dataset.campusStop as CampusStop] };
  });
  const next = marks.findIndex((m) => m.y > 0);
  if (next === 0) return marks[0].at;
  if (next < 0) return 1;
  const a = marks[next - 1];
  const b = marks[next];
  return a.at + ((b.at - a.at) * -a.y) / (b.y - a.y);
};

/** Covers, one per story; each opens in a popup and plays on into the next. */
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

function NextStory() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="ps-you" onClick={() => setOpen(true)}>
        <span className="ps-you__ring" aria-hidden>
          ’27
        </span>
        <span>
          <strong>What to expect</strong>
          Four photos from Summit ’25
        </span>
      </button>
      {open && <StoryViewer stories={[NEXT_STORY]} start={0} title="photos from Summit ’25" onClose={() => setOpen(false)} />}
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
            <Stories stories={s.summit.stories} year={s.title} />
          </>
        )}
      </article>
    </li>
  );
}

export default function PastSummitsPage() {
  usePageMeta({
    title: 'Past Summits — Emerald Summit',
    description: 'Photos and numbers from Emerald Summit ’25 and ’26, with Emerald High’s campus in 3D.',
    path: PAST_SUMMITS_PATH,
  });
  // Keep it out of search for now, and take the tag away on leaving.
  useEffect(() => {
    const tag = document.createElement('meta');
    tag.name = 'robots';
    tag.content = 'noindex, nofollow';
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);

  return (
    <div className="lp lp-page lp-night ps">
      <CampusCanvas className="ps-backdrop" progressAt={progressAt} />
      <LandingNav overlay />
      <main id="main">
        <section className="ps-hero" data-campus-stop="start" aria-labelledby="past-title">
          <div className="container">
            <h1 id="past-title">Past Summits</h1>
            <p>Two so far, at a school that was still being built. Scroll to see it go up.</p>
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
              <h2 id="past-next">Emerald Summit ’27</h2>
              <p className="ps-card__text">{VENUE}. Free to attend.</p>
              <NextStory />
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
