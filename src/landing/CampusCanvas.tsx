import { useEffect, useRef, type MutableRefObject } from 'react';
import { reducedMotion } from '../components/verse/useCircleReveal';
import type { Hung } from './campus/hang';
import type { CampusScene } from './campusScene';
import { useSkyTime } from './skyTime';
import './pastSummits.css';

export type CampusStops = Record<string, number>;

/** Where the homes, streets and parks around the school come from; OpenStreetMap's license asks for it wherever the campus shows. */
export function MapCredit() {
  return (
    <p className="ps-credit">
      Map data ©{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
        OpenStreetMap contributors
      </a>
    </p>
  );
}

/**
 * The 3D campus (campusScene.ts, loaded on demand) over a still picture of it,
 * which stays if three.js can't run. `progressAt` says how far along it is, or
 * null to leave it; it is asked again on scroll, on resize and when it changes.
 * With `photos`, by stop, it is the whole walk through the rooms (campus/tour.ts).
 * `scene` is filled in once it runs, `onReady` is called with its first picture
 * drawn, and `onFail` if it can't run.
 */
export default function CampusCanvas({ className, progressAt, pace, photos, scene, onReady, onFail }: {
  className: string;
  progressAt: (stops: CampusStops) => number | null;
  pace?: number;
  photos?: Record<string, Hung[]>;
  scene?: MutableRefObject<CampusScene | null>;
  onReady?: () => void;
  onFail?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CampusScene | null>(null);
  const updateRef = useRef<() => void>();
  const progressRef = useRef(progressAt);
  const failRef = useRef(onFail);
  const readyRef = useRef(onReady);
  const skyTime = useSkyTime();
  const skyRef = useRef(skyTime);
  useEffect(() => {
    skyRef.current = skyTime;
    sceneRef.current?.setTime(skyTime);
  }, [skyTime]);
  useEffect(() => {
    progressRef.current = progressAt;
    updateRef.current?.();
  }, [progressAt]);

  useEffect(() => {
    const el = canvas.current;
    // jsdom has no WebGL, so tests never load three.js.
    if (!el || /jsdom/i.test(navigator.userAgent)) return;
    let cancelled = false;
    let stops: CampusStops | null = null;
    const update = () => {
      const p = stops && progressRef.current(stops);
      if (p !== null) sceneRef.current?.setProgress(p);
    };
    updateRef.current = update;
    import('./campusScene')
      .then(({ createCampusScene, CAMPUS_STOPS, TOUR_STOPS }) => {
        if (cancelled) return;
        stops = photos ? TOUR_STOPS : CAMPUS_STOPS;
        sceneRef.current = createCampusScene(el, reducedMotion(), skyRef.current, pace, photos);
        if (scene) scene.current = sceneRef.current;
        if (!sceneRef.current) failRef.current?.();
        update();
        return sceneRef.current?.ready.then(() => {
          if (cancelled) return;
          el.dataset.ready = '';
          readyRef.current?.();
        });
      })
      .catch(() => {
        // three.js failed to load: the still picture behind the canvas stays.
        if (!cancelled) failRef.current?.();
      });
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      sceneRef.current?.dispose();
      sceneRef.current = null;
      if (scene) scene.current = null;
    };
  }, [pace, photos, scene]);

  return (
    <div className={`ps-campus ${className}`} aria-hidden>
      <canvas ref={canvas} />
    </div>
  );
}
