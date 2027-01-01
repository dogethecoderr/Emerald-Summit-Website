// EAF over the years (PAST_SUMMITS_PATH, opened from the nav's Summit '27 menu and
// the landing page's previous-years section): one level flight around Emerald High
// in 3D as you scroll (src/landing/campus/tour.ts), from the school's plan to
// Summit '27. The school goes up around you, photos rise along the way, and it
// goes once through the gym. Each card is placed by how far along the flight its
// stop is, so the whole page scrolls at one even speed. Words, dates and photos
// are in src/models/pastSummits.ts. The sky follows the theme button and the clock
// (src/landing/skyTime.ts); the page's own cards stay on night colors. With reduced
// motion, or without WebGL, the photos are on the page itself and nothing flies.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import { reducedMotion } from '../components/verse/useCircleReveal';
import { CHAPTERS, PAST_SUMMITS_PATH, PHOTO_CHAPTERS, STORIES, YEARS_TITLE, type Chapter } from '../models/pastSummits';
import { SUMMIT_DATE_LABEL, VENUE } from '../models/summitFacts';
import { usePageMeta } from '../lib/pageMeta';
import { opened, settled, tellApp, useAppTicks, useInApp } from '../lib/inApp';
import StoryViewer from '../landing/StoryViewer';
import CampusCanvas, { MapCredit, type CampusStops } from '../landing/CampusCanvas';
import type { Hung } from '../landing/campus/hang';
import { TOUR, TOUR_STOPS } from '../landing/campus/tour';
import type { CampusScene } from '../landing/campusScene';
import '../landing/landing.css';
import SpotButton from '../landing/SpotButton';
import '../landing/pastSummits.css';
import '../landing/inApp.css';

/** What stands along the way, by stop. */
const HUNG: Record<string, Hung[]> = Object.fromEntries(CHAPTERS.flatMap((c) => (c.photos || c.boards ? [[c.stop, c.photos ?? c.boards!]] : [])));

/** Where a card sits when the flight is at its stop: the middle of the screen, or low on narrow ones, with the campus showing above. */
const cardLine = () => window.innerHeight * (window.innerWidth < 900 ? 0.68 : 0.5);

const progressAt = (stops: CampusStops) => {
  const mid = cardLine();
  const marks = [...document.querySelectorAll<HTMLElement>('[data-campus-stop]')].map((m) => {
    const r = m.getBoundingClientRect();
    return { y: r.top + r.height / 2 - mid, at: stops[m.dataset.campusStop!] };
  });
  const next = marks.findIndex((m) => m.y > 0);
  if (next === 0) return marks[0].at;
  if (next < 0) return marks[marks.length - 1].at;
  const a = marks[next - 1];
  const b = marks[next];
  return a.at + ((b.at - a.at) * -a.y) / (b.y - a.y);
};

const YEARS = [...CHAPTERS.flatMap((c) => (c.year ? [c.year] : [])), '’27'] as const;
const yearId = (year: string) => `year-${year.replace(/\D/g, '').slice(-2)}`;
/** Jumps to a year, and shows which one you are in. */
function Years({ onJump }: { onJump: () => void }) {
  const [now, setNow] = useState<string>(YEARS[0]);
  useEffect(() => {
    const update = () => {
      const passed = YEARS.filter((y) => (document.getElementById(yearId(y))?.getBoundingClientRect().top ?? Infinity) < window.innerHeight * 0.75);
      setNow(passed[passed.length - 1] ?? YEARS[0]);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const goTo = (year: string) => {
    const card = document.getElementById(yearId(year))?.querySelector<HTMLElement>('[data-campus-stop]');
    if (!card) return;
    const r = card.getBoundingClientRect();
    onJump();
    window.scrollTo({ top: window.scrollY + r.top + r.height / 2 - cardLine(), behavior: 'instant' });
    card.focus({ preventScroll: true });
  };
  return (
    <nav className="ps-years" aria-label="Jump to a year">
      {YEARS.map((y) => (
        <button key={y} type="button" onClick={() => goTo(y)} aria-current={y === now ? 'true' : undefined}>
          {y}
        </button>
      ))}
    </nav>
  );
}

function Stop({ c, flat, onPhoto }: { c: Chapter; flat: boolean; onPhoto: (stop: string, n: number) => void }) {
  const count = c.photos?.length;
  return (
    <li id={c.year && yearId(c.year)} className={c.aside ? 'ps-aside' : undefined} style={{ '--at': TOUR_STOPS[c.stop] } as CSSProperties}>
      <article className={`ps-card${c.summit ? ' ps-card--summit' : ''}`} data-campus-stop={c.stop} tabIndex={-1}>
        {c.when && <p className="ps-card__when">{c.when}</p>}
        <h2>{c.title}</h2>
        <p className="ps-card__text">{c.text}</p>
        {c.summit && (
          <>
            <dl className="ps-facts">
              {c.summit.facts.map(([n, label]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{n}</dd>
                </div>
              ))}
            </dl>
            <p className="ps-card__keynote">
              <strong>Keynote</strong> {c.summit.keynote}
            </p>
          </>
        )}
        {c.boards && (
          <ul className={flat ? 'ps-list' : 'visually-hidden'}>
            {c.boards.map((b) => (
              <li key={b.big}>
                <strong>{b.big}</strong> {b.small}
              </li>
            ))}
          </ul>
        )}
        {c.photos && !flat && (
          <button type="button" className="ps-see" onClick={() => onPhoto(c.stop, 0)} aria-label={`${c.title}: open ${count} photos`}>
            <span aria-hidden>
              {c.photos.slice(0, 3).map(({ photo, focus }) => (
                <img key={photo.src} src={photo.src} alt="" width={photo.width} height={photo.height} style={{ objectPosition: focus }} loading="lazy" />
              ))}
            </span>
            {count} photos
          </button>
        )}
      </article>
      {c.photos && flat && (
        <ul className="ps-photos">
          {c.photos.map(({ photo, headline, tag, focus }, n) => (
            <li key={photo.src}>
              <button type="button" onClick={() => onPhoto(c.stop, n)}>
                <img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} style={{ objectPosition: focus }} loading="lazy" />
                <span>
                  {tag && <small>{tag}</small>}
                  {headline}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default function PastSummitsPage() {
  usePageMeta({
    title: `${YEARS_TITLE} — Emerald Summit`,
    description: 'Fly around Emerald High in 3D as it is built, past the photos of Emerald Summit ’25 and ’26.',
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

  const inApp = useInApp();
  const [shown, setShown] = useState(false);
  const onReady = useCallback(async () => {
    if (!inApp) return;
    await settled();
    await opened();
    setShown(true);
  }, [inApp]);
  useAppTicks(inApp != null, '[data-campus-stop]');
  const [flat, setFlat] = useState(reducedMotion);
  const [open, setOpen] = useState<{ story: number; slide: number } | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const scene = useRef<CampusScene | null>(null);
  const photoOpen = open != null;
  useEffect(() => {
    if (!photoOpen) return;
    tellApp('covered');
    return () => tellApp('uncovered');
  }, [photoOpen]);
  const show = useCallback((stop: string, slide: number) => {
    const story = PHOTO_CHAPTERS.findIndex((c) => c.stop === stop);
    if (story >= 0) setOpen({ story, slide });
  }, []);

  const onFail = useCallback(() => {
    setFlat(true);
    void onReady();
  }, [onReady]);

  // The photos along the way are pictures inside the canvas behind the page, so clicks on them are found here.
  useEffect(() => {
    if (flat) return;
    const over = (e: { target: EventTarget | null; clientX: number; clientY: number }) => {
      if (e.target instanceof Element && e.target.closest('a, button, .ps-card, header, footer, .st, .st-overlay')) return null;
      const hit = scene.current?.photoAt(e.clientX, e.clientY);
      return hit && PHOTO_CHAPTERS.some((c) => c.stop === hit.hang) ? hit : null;
    };
    const click = (e: MouseEvent) => {
      const hit = over(e);
      if (hit) show(hit.hang, hit.n);
    };
    let cursor: [number, number] | null = null;
    const move = (e: MouseEvent) => {
      cursor = [e.clientX, e.clientY];
      page.current?.toggleAttribute('data-over-photo', !!over(e));
    };
    // The photos also move under a cursor that is still, as the view turns or the page scrolls.
    const look = setInterval(() => {
      if (!cursor || document.hidden) return;
      const [clientX, clientY] = cursor;
      page.current?.toggleAttribute('data-over-photo', !!over({ target: document.elementFromPoint(clientX, clientY), clientX, clientY }));
    }, 200);
    window.addEventListener('click', click);
    window.addEventListener('mousemove', move, { passive: true });
    return () => {
      clearInterval(look);
      window.removeEventListener('click', click);
      window.removeEventListener('mousemove', move);
    };
  }, [flat, show]);

  return (
    <div
      ref={page}
      className={`lp lp-page lp-night ps${inApp ? ' in-app' : ''}`}
      data-shown={shown || undefined}
      style={inApp ? ({ '--app-top': `${inApp.top}px`, '--app-bottom': `${inApp.bottom}px` } as CSSProperties) : undefined}
    >
      <CampusCanvas className="ps-backdrop" progressAt={progressAt} photos={HUNG} scene={scene} onReady={onReady} onFail={onFail} />
      {!inApp && <LandingNav overlay />}
      <Years onJump={() => scene.current?.cut()} />
      <main id="main" className={flat ? undefined : 'ps-track'} style={{ '--long': TOUR.long } as CSSProperties}>
        <section className="ps-hero" data-campus-stop="start" aria-labelledby="past-title">
          <div className="container">
            <h1 id="past-title">{YEARS_TITLE}</h1>
            <p>
              {flat
                ? 'Experience the Summit over the years, at a school that was still being built around it.'
                : 'Experience the Summit over the years. Scroll, and watch the school go up around it.'}
            </p>
          </div>
        </section>
        <ol className="container ps-story">
          {CHAPTERS.map((c) => (
            <Stop key={c.stop} c={c} flat={flat} onPhoto={show} />
          ))}
        </ol>
        <section id={yearId('’27')} className="ps-next" aria-labelledby="past-next">
          <div className="container">
            <div className="ps-card ps-card--summit" data-campus-stop="summit27" tabIndex={-1}>
              <p className="ps-card__when">{SUMMIT_DATE_LABEL}</p>
              <h2 id="past-next">Emerald Summit ’27</h2>
              <p className="ps-card__text">{VENUE}. Free to attend.</p>
              <SpotButton />
            </div>
            <MapCredit />
          </div>
        </section>
      </main>
      {!inApp && <LandingFooter />}
      {open && <StoryViewer stories={STORIES} start={open.story} slide={open.slide} title={YEARS_TITLE} onClose={() => setOpen(null)} />}
    </div>
  );
}
