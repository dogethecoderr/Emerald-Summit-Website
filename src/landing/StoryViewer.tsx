// Stories in a popup, like the NBA app's: tap or swipe through photos that each
// have a short headline. The filling progress bar is the timer, so
// pausing the CSS animation pauses the story.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, X } from '@/components/icons';
import { reducedMotion } from '../components/verse/useCircleReveal';

export interface StorySlide {
  photo: { src: string; alt: string; width: number; height: number };
  headline: string;
  /** A small line above the headline, such as the discipline. */
  tag?: string;
  /** What must stay in view when the photo is cropped (CSS object-position). */
  focus?: string;
  cta?: { label: string; to: string };
}

export interface Story {
  label: string;
  slides: StorySlide[];
}

/** Mount it to open it, at `slide` of `stories[start]`; it runs on into the stories after that. */
export default function StoryViewer({ stories, start, slide: first = 0, title, onClose }: { stories: Story[]; start: number; slide?: number; title: string; onClose: () => void }) {
  const [[s, i], setAt] = useState<[number, number]>([start, first]);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [loaded, setLoaded] = useState('');
  const [still] = useState(reducedMotion);
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const down = useRef<{ x: number; y: number; t: number } | null>(null);

  const { label, slides } = stories[s];
  const slide = slides[i];
  const { photo } = slide;
  const following = slides[i + 1] ?? stories[s + 1]?.slides[0];
  const playing = !paused && !held && loaded === photo.src;

  const next = () => {
    if (i + 1 < slides.length) setAt([s, i + 1]);
    else if (following) setAt([s + 1, 0]);
    else onClose();
  };
  const back = () => {
    if (i > 0) setAt([s, i - 1]);
    else if (s > 0) setAt([s - 1, stories[s - 1].slides.length - 1]);
  };

  useEffect(() => {
    if (following) new Image().src = following.photo.src;
  }, [following]);

  const release = (e: React.PointerEvent) => {
    const from = down.current;
    const box = e.currentTarget.getBoundingClientRect();
    down.current = null;
    setHeld(false);
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (dy > 90 && dy > Math.abs(dx)) onClose();
    else if (Math.abs(dx) > 50) (dx < 0 ? next : back)();
    // A longer press was only holding the photo still.
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && e.timeStamp - from.t < 300) (e.clientX - box.left < box.width / 3 ? back : next)();
  };

  return (
    <Dialog.Root open onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="st-overlay" />
        <Dialog.Content
          className="lp lp-night st"
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            opener?.focus({ preventScroll: true });
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') next();
            if (e.key === 'ArrowLeft') back();
            if (e.key === ' ' && e.target === e.currentTarget) {
              e.preventDefault();
              setPaused(!paused);
            }
          }}
        >
          <div
            className="st__stage"
            data-tall={photo.height > photo.width || undefined}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              down.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
              setHeld(true);
            }}
            onPointerUp={release}
            onPointerCancel={() => {
              down.current = null;
              setHeld(false);
            }}
          >
            <img
              key={photo.src}
              src={photo.src}
              width={photo.width}
              height={photo.height}
              alt={photo.alt}
              draggable={false}
              style={{ objectPosition: slide.focus }}
              onLoad={() => setLoaded(photo.src)}
              onError={() => setLoaded(photo.src)}
            />
          </div>

          <div className="st__top">
            <div className="st__bars" aria-hidden>
              {slides.map((x, n) => (
                <span key={x.photo.src}>
                  <i
                    key={n === i ? `${s}-${i}` : 'idle'}
                    className={n < i || (n === i && still) ? 'is-full' : n === i ? 'is-on' : undefined}
                    style={{ animationPlayState: playing ? 'running' : 'paused' }}
                    // The very last slide waits, so nobody is thrown out while reading it.
                    onAnimationEnd={following ? next : undefined}
                  />
                </span>
              ))}
            </div>
            <div className="st__head">
              <p>
                <strong>{label}</strong> <span>{title}</span>
              </p>
              {!still && (
                <button type="button" className="lp-icon-btn" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play' : 'Pause'}>
                  {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
                </button>
              )}
              <Dialog.Close className="lp-icon-btn" aria-label="Close">
                <X aria-hidden />
              </Dialog.Close>
            </div>
          </div>

          <div className="st__words" aria-live={paused || still ? 'polite' : 'off'}>
            {slide.tag && <p className="st__tag">{slide.tag}</p>}
            <Dialog.Title className="st__headline">{slide.headline}</Dialog.Title>
            <span className="visually-hidden">
              {i + 1} of {slides.length}
            </span>
            {slide.cta && (
              <Link to={slide.cta.to} className="lp-btn">
                {slide.cta.label} <ArrowRight aria-hidden />
              </Link>
            )}
          </div>

          <button type="button" className="lp-icon-btn st__step st__step--back" onClick={back} disabled={s === 0 && i === 0} aria-label="Previous">
            <ChevronLeft aria-hidden />
          </button>
          <button type="button" className="lp-icon-btn st__step st__step--next" onClick={next} aria-label="Next">
            <ChevronRight aria-hidden />
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
