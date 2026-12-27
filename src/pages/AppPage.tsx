// /app: the Emerald Summit app's own page. It opens on the Summit's ridge in
// daylight with a phone coming up over it, then the app's video, and what the
// app is for: checking in, notifications, your day, the six disciplines. The
// phones play recordings of the real app (PhoneClip). Store links live in
// src/lib/appStores.ts, the data in src/models/app.ts, styles in
// src/landing/appPage.css.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import { RIDGES, RIDGE_WIDTH } from '../components/skyGeometry';
import { Maximize2, Play } from '@/components/icons';
import { cn } from '@/lib/utils';
import { useFullScreen } from '../landing/FullScreenVideo';
import PhoneClip from '../landing/PhoneClip';
import WorldFilm from '../landing/WorldFilm';
import WorldStage from '../landing/WorldStage';
import { APP_STORE_URL, PLAY_STORE_URL } from '../lib/appStores';
import { useJsonLd, usePageMeta } from '../lib/pageMeta';
import { APP_FILM, APP_FOR, APP_PATH, APP_WORLDS, clipStill } from '../models/app';
import '../landing/landing.css';
import '../landing/appPage.css';

/** When a notification lands on the lock screen in lock.mp4, in seconds. */
const LOCK_BUZZ = [0.7, 2.48, 4.23] as const;

export default function AppPage() {
  const navigate = useNavigate();
  usePageMeta({
    title: 'Get the app | Emerald Summit 2027',
    description: 'The Emerald Summit app for iPhone and iPad: your schedule, your QR pass for check-in, and notifications when something changes. Free, and built by Emerald High students.',
    path: APP_PATH,
    image: { path: '/app-media/share.jpg', alt: 'The Emerald Summit app on a phone, over the Summit’s mountain ridge' },
  });
  useJsonLd([
    {
      '@context': 'https://schema.org',
      '@type': 'MobileApplication',
      name: 'Emerald Summit',
      operatingSystem: 'iOS 15.0 or later',
      applicationCategory: 'EducationalApplication',
      url: `https://emerald-summit.vercel.app${APP_PATH}`,
      ...(APP_STORE_URL ? { downloadUrl: APP_STORE_URL } : {}),
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@type': 'NGO', name: 'Emerald High School Academic Foundation', url: 'https://www.ehsacademics.org' },
    },
  ]);

  return (
    <div className="lp lp-page ap-page">
      <LandingNav />
      <main id="main">
        {/* Daylight on the Summit's own ridge; the phone stands behind the nearest range. */}
        <section className="ap-hero" aria-labelledby="app-title">
          <div className="ap-hero__sun" aria-hidden />
          <Range index={0} />
          <Range index={1} />
          <PhoneClip
            name="hero"
            className="ap-hero__phone"
            label="The app opening, then Home, a discipline, a schedule filling up and a check-in pass"
          />
          <Range index={2} />
          <div className="container ap-hero__inner">
            <h1 id="app-title">The whole Summit, in your pocket.</h1>
            <p className="lead">Your schedule, your check-in pass, and a buzz when something changes.</p>
            <GetTheApp />
          </div>
        </section>

        {/* The video, on the ground the ridge runs down into. */}
        <section id="video" className="lp-night ap-film" aria-labelledby="film-title">
          <div className="container lp-grid ap-film__grid">
            <div className="ap-film__text">
              <h2 id="film-title">The Emerald Summit app.</h2>
              <p className="lead">See it all in {APP_FILM.seconds} seconds. Sound on.</p>
            </div>
            <Film />
            <Photo className="ap-film__a" src="/gallery/photo-17.jpg" alt="Two students answer a question on the gym floor" />
            <Photo className="ap-film__b" src="/gallery/photo-13.jpg" alt="A student explains the chair she designed to another student" />
            <Photo className="ap-film__c" src="/gallery/photo-04.jpg" alt="The whole crowd on its feet in the bleachers" />
          </div>
        </section>

        {/* Check-in: the pass, in front of the door it opens. */}
        <section id="check-in" className="lp-section ap-checkin" aria-labelledby="checkin-title">
          <div className="container lp-grid">
            <h2 id="checkin-title">One scan and you’re in.</h2>
            <p className="lead ap-checkin__text">
              Your QR pass lives in the app. Hold it up at the front desk on Summit morning, a volunteer scans it, and
              you walk in.
            </p>
            <Photo className="ap-checkin__photo" src="/app-media/letters.jpg" alt="Lit EHS letters and balloons at the Emerald High entrance" />
            <PhoneClip name="pass" className="ap-checkin__phone" label="A check-in pass opening full screen, then changing to checked in" />
          </div>
        </section>

        {/* Notifications: the reason to have the app over the website. */}
        <section id="notifications" className="lp-night ap-buzz" aria-labelledby="buzz-title">
          <img className="ap-buzz__photo" src="/app-media/crowd.jpg" alt="" width={2000} height={1330} loading="lazy" decoding="async" />
          <div className="container lp-grid ap-buzz__grid">
            <div className="ap-buzz__text">
              <h2 id="buzz-title">Plans change. Your phone tells you.</h2>
              <p className="lead">
                Organizers post an update and it lands on your lock screen. On Summit day you also get a reminder before
                each of your tracks.
              </p>
              <p>The website can’t send you notifications. The app can.</p>
            </div>
            <PhoneClip name="lock" className="ap-buzz__phone" buzzAt={LOCK_BUZZ} label="Emerald Summit notifications arriving on a lock screen" />
          </div>
        </section>

        <section id="your-day" className="lp-section ap-day" aria-labelledby="day-title">
          <div className="container lp-grid">
            <PhoneClip name="day" className="ap-day__phone" label="Five tracks being added to My Day, one after another" />
            <div className="ap-day__text">
              <h2 id="day-title">Build your day, track by track.</h2>
              <dl className="ap-rows">
                <div>
                  <dt>Pick a track</dt>
                  <dd>Your seat is saved, and it drops into your schedule with its time and room.</dd>
                </div>
                <div>
                  <dt>Bring your team</dt>
                  <dd>Share a code and answer your track’s questions together.</dd>
                </div>
                <div>
                  <dt>Show up</dt>
                  <dd>On Summit day, Home shows what’s next and where to go.</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <Worlds />

        <section id="who" className="lp-section" aria-labelledby="who-title">
          <div className="container lp-grid ap-who">
            <div className="ap-who__head">
              <h2 id="who-title">Made for everyone who’s coming.</h2>
              <p className="lead">
                Already signed up on the website? Sign in with the same email and your day is there waiting.
              </p>
            </div>
            <dl className="ap-rows ap-who__rows">
              {APP_FOR.map((r) => (
                <div key={r.who}>
                  <dt>{r.who}</dt>
                  <dd>{r.what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <section id="get" className="lp-night lp-cta ap-close" aria-labelledby="get-title">
        <div className="container lp-cta__inner">
          <h2 id="get-title">See you January 23.</h2>
          <p className="lp-cta__lede">Free, with no ads, and built by Emerald High students.</p>
          <GetTheApp />
          <button type="button" className="ap-close__web" onClick={() => navigate('/home')}>
            Or use the website
          </button>
        </div>
      </section>
      <LandingFooter />
    </div>
  );
}

/** The store badges, and on a computer a code that opens the App Store on an iPhone. */
function GetTheApp() {
  return (
    <div className="ap-get">
      {APP_STORE_URL && (
        <div className="ap-get__qr">
          <QRCodeSVG value={APP_STORE_URL} size={92} level="M" bgColor="transparent" fgColor="currentColor" aria-label="QR code for the app’s App Store page" role="img" />
          <span>Scan with your iPhone</span>
        </div>
      )}
      <div className="ap-get__stores">
        {APP_STORE_URL && (
          <a className="ap-badge" href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">
            <img src="/app-media/app-store.png" width={564} height={168} alt="Download on the App Store" />
          </a>
        )}
        {PLAY_STORE_URL ? (
          <a className="ap-badge" href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
            <img src="/app-media/google-play.png" width={564} height={168} alt="Get it on Google Play" />
          </a>
        ) : (
          <p className="ap-badge ap-badge--soon">
            <span>Coming soon to</span> Google Play
          </p>
        )}
      </div>
    </div>
  );
}

/** One range of the landing page's ridge, in daylight. 0 is the farthest; its peak stands over the phone. */
function Range({ index }: { index: 0 | 1 | 2 }) {
  const ridge = RIDGES[index];
  return (
    <svg className={`ap-range ap-range--${index}`} viewBox={`0 0 ${RIDGE_WIDTH} ${ridge.height}`} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={`ap-relief-${index}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`ap-mask-${index}`}>
          <rect width={RIDGE_WIDTH} height={ridge.height} fill={`url(#ap-relief-${index})`} />
        </mask>
      </defs>
      <path d={ridge.path} fill="currentColor" />
      <g mask={`url(#ap-mask-${index})`}>
        {ridge.facets.map((f) => (
          <path key={f.shade} d={f.d} className="ap-range__face" style={{ opacity: f.shade * 0.4 }} />
        ))}
      </g>
    </svg>
  );
}

function Photo({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <figure className={cn('ap-photo', className)}>
      <img src={src} alt={alt} loading="lazy" decoding="async" />
    </figure>
  );
}

/** The video: its cover until someone presses play, then the browser's own controls. */
function Film() {
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const start = () => {
    setStarted(true);
    void ref.current?.play()?.catch(() => {});
  };
  const fullScreen = useFullScreen(ref, (playing) => {
    setStarted(true);
    if (playing) start();
  });
  return (
    <div className="ap-film__player">
      <video
        ref={ref}
        src={APP_FILM.src}
        poster={APP_FILM.poster}
        width={1080}
        height={1920}
        preload="none"
        playsInline
        controls={started}
        // The button over it does this, and works in more places.
        controlsList="nofullscreen"
        aria-label="The Emerald Summit app video"
      />
      {!started && (
        <button type="button" className="ap-film__play" aria-label="Play the video" onClick={start}>
          <span><Play weight="fill" aria-hidden /></span>
        </button>
      )}
      <button type="button" className="ap-onvideo ap-film__full" onClick={fullScreen.open}>
        <Maximize2 aria-hidden /> Full screen
      </button>
      {fullScreen.viewer}
    </div>
  );
}

/**
 * Six disciplines: tap a name and the phone opens that one, then makes way for
 * photos of it (WorldStage), and its video plays beside it. Until someone picks, each recording leads into the next,
 * beside a photo of the real thing.
 */
function Worlds() {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState(false);
  const [sound, setSound] = useState(false);
  const reduceMotion = useReducedMotion();
  const world = APP_WORLDS[at];

  // The next photo is fetched ahead, so it never pops in blank.
  useEffect(() => {
    if (at === 0 || picked) return;
    new Image().src = APP_WORLDS[(at + 1) % APP_WORLDS.length].photo;
  }, [at, picked]);

  return (
    <section id="disciplines" className="lp-night ap-worlds" data-world={world.id} data-picked={picked || undefined} aria-labelledby="worlds-title">
      <div className="container lp-grid ap-worlds__grid">
        <div className="ap-worlds__list">
          <h2 id="worlds-title">Six disciplines. Go on, tap one.</h2>
          <ul>
            {APP_WORLDS.map((w, i) => (
              <li key={w.id}>
                <button
                  type="button"
                  aria-pressed={i === at}
                  onClick={() => {
                    setPicked(true);
                    setAt(i);
                  }}
                >
                  {w.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
        {picked ? (
          <WorldStage key={world.id} world={world} />
        ) : (
          <PhoneClip
            name={world.id}
            className="ap-worlds__phone"
            label={`${world.name} opening in the app`}
            poster={reduceMotion ? clipStill(world.id) : undefined}
            onEnded={reduceMotion ? undefined : () => setAt((i) => (i + 1) % APP_WORLDS.length)}
          />
        )}
        <figure className="ap-worlds__photo" key={`${world.id}${picked}`}>
          {picked ? (
            <WorldFilm id={world.id} name={world.name} sound={sound} onSound={setSound} />
          ) : (
            <img src={world.photo} alt={world.alt} loading="lazy" decoding="async" />
          )}
          <figcaption>{world.about}</figcaption>
        </figure>
      </div>
    </section>
  );
}
