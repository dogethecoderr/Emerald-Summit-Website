// One discipline's video on the app page (public/app-media/<id>-film.mp4,
// portrait), in place of its photo once someone picks that discipline. It
// starts by itself without sound, since a click on a name isn't asking for
// music, and pauses when it's scrolled away. Under reduced motion it waits
// for the play button.
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Maximize2, Pause, Play, Volume2, VolumeX } from '@/components/icons';
import { filmPoster, filmSrc } from '../models/app';
import { useFullScreen } from './FullScreenVideo';

interface WorldFilmProps {
  id: string;
  name: string;
  /** Kept by the page, so the next discipline picked keeps the choice. */
  sound: boolean;
  onSound: (on: boolean) => void;
}

export default function WorldFilm({ id, name, sound, onSound }: WorldFilmProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduceMotion = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  /** Whether it should be playing while it's on screen. */
  const wanted = useRef(!reduceMotion);

  const play = () => {
    const video = ref.current;
    if (!video) return;
    void video.play()?.catch(() => {
      // Some browsers refuse to start a video with sound: play it without.
      if (video.muted || !wanted.current) return;
      onSound(false);
      video.muted = true;
      void video.play()?.catch(() => {});
    });
  };

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (wanted.current) play();
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        // A fast scroll reports more than one at once; the last is where it is now.
        if (entries[entries.length - 1].intersectionRatio < 0.2) video.pause();
        else if (wanted.current && !video.ended) play();
      },
      { threshold: [0, 0.2] },
    );
    io.observe(video);
    return () => io.disconnect();
    // Each discipline mounts its own (keyed by the page), so this runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React sets `muted` only once, so the sound button sets it here.
  useEffect(() => {
    if (ref.current) ref.current.muted = !sound;
    // The app video above may still be playing out of sight.
    if (sound) document.querySelector<HTMLVideoElement>('.ap-film__player video')?.pause();
  }, [sound]);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    wanted.current = video.paused;
    if (video.paused) play();
    else video.pause();
  };

  // Paused in full screen stays paused.
  const fullScreen = useFullScreen(ref, (playing) => {
    wanted.current = playing;
    if (playing) play();
  });
  const watch = () => {
    // Coming back into view mustn't start it behind the viewer.
    wanted.current = false;
    fullScreen.open();
  };

  return (
    <div className="ap-worlds__film">
      <video
        ref={ref}
        src={filmSrc(id)}
        poster={filmPoster(id)}
        width={720}
        height={1280}
        aria-label={`The ${name} video: photos and music, no talking`}
        muted
        playsInline
        preload="none"
        onClick={toggle}
        onVolumeChange={(e) => onSound(!e.currentTarget.muted)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className="ap-worlds__buttons">
        <button type="button" className="ap-onvideo" onClick={() => onSound(!sound)} aria-label={sound ? 'Turn the sound off' : 'Turn the sound on'}>
          {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
          {!sound && <span>Tap for sound</span>}
        </button>
        <button type="button" className="ap-onvideo" onClick={toggle} aria-label={playing ? `Pause the ${name} video` : `Play the ${name} video`}>
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        </button>
        <button type="button" className="ap-onvideo" onClick={watch} aria-label={`Watch the ${name} video full screen`}>
          <Maximize2 aria-hidden />
        </button>
      </div>
      {fullScreen.viewer}
    </div>
  );
}
