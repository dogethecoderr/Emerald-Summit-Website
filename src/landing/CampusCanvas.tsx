import { useEffect, useRef } from 'react';
import { reducedMotion } from '../components/verse/useCircleReveal';
import type { CampusScene, CampusStop } from './campusScene';
import { useSkyTime } from './skyTime';
import './pastSummits.css';

export type CampusStops = Record<CampusStop, number>;

/**
 * The 3D campus (campusScene.ts, loaded on demand) over a still picture of it,
 * which stays if three.js can't run. `progressAt` says how much is built, 0 to
 * 1, or null to leave it; it is asked again on scroll, on resize and when it changes.
 */
export default function CampusCanvas({ className, progressAt, pace }: {
  className: string;
  progressAt: (stops: CampusStops) => number | null;
  pace?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CampusScene | null>(null);
  const updateRef = useRef<() => void>();
  const progressRef = useRef(progressAt);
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
      .then(({ createCampusScene, CAMPUS_STOPS }) => {
        if (cancelled) return;
        stops = CAMPUS_STOPS;
        sceneRef.current = createCampusScene(el, reducedMotion(), skyRef.current, pace);
        if (!sceneRef.current) return;
        el.dataset.ready = '';
        update();
      })
      .catch(() => {
        // three.js failed to load: the still picture behind the canvas stays.
      });
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [pace]);

  return (
    <div className={`ps-campus ${className}`} aria-hidden>
      <canvas ref={canvas} />
    </div>
  );
}
