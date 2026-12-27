// The middle of the disciplines section once someone picks one: the phone
// opens that discipline, then steps aside for photos of the real thing, a
// tall one or two wide ones at a time, and comes back after the last.
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play } from '@/components/icons';
import { clipStill, type AppWorld } from '../models/app';
import PhoneClip from './PhoneClip';

/** How long each set of photos stays up. */
const PHOTOS_MS = 3600;
/** The part of the recording that plays, in seconds: the tap, and the discipline opening. */
const OPENING = [0.8, 4.6] as const;

export default function WorldStage({ world }: { world: AppWorld }) {
  const reduceMotion = useReducedMotion();
  /** Which photos are up; -1 while it's the phone. */
  const [at, setAt] = useState(-1);
  const [held, setHeld] = useState(false);
  const onPhotos = at >= 0;
  const pages = world.photos;

  useEffect(() => {
    if (!onPhotos || held) return;
    const next = window.setTimeout(() => setAt(at + 1 < pages.length ? at + 1 : -1), PHOTOS_MS);
    return () => window.clearTimeout(next);
  }, [onPhotos, held, at, pages]);

  return (
    <div className="ap-worlds__phone ap-stage" data-photos={onPhotos || undefined}>
      <PhoneClip
        name={world.id}
        label={`${world.name} opening in the app`}
        poster={reduceMotion ? clipStill(world.id) : undefined}
        part={OPENING}
        resting={onPhotos}
        onEnded={() => setAt(0)}
      />
      <figure className="ap-stage__photos" aria-hidden={!onPhotos}>
        <div className="ap-stage__pages">
          {pages.map((page, i) => (
            <div key={page[0].src} className="ap-stage__page" data-on={i === at || undefined} aria-hidden={i !== at}>
              {page.map((p) => <img key={p.src} src={p.src} alt={p.alt} decoding="async" />)}
            </div>
          ))}
          <button type="button" className="ap-onvideo" onClick={() => setHeld(!held)} aria-label={held ? 'Play the photos' : 'Pause the photos'}>
            {held ? <Play aria-hidden /> : <Pause aria-hidden />}
          </button>
        </div>
        <figcaption>Past Summits at Emerald High</figcaption>
      </figure>
    </div>
  );
}
