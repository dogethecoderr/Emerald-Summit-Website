// A phone playing a recording of the real app (public/app-media/<name>.mp4,
// silent). It plays only while it's on screen and only downloads once it's
// close. Under reduced motion it waits for the play button.
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Maximize2, Pause, Play } from '@/components/icons';
import { clipPoster, clipSrc } from '../models/app';
import { cn } from '@/lib/utils';
import { useFullScreen } from './FullScreenVideo';

interface PhoneClipProps {
  name: string;
  /** What the recording shows, for screen readers. */
  label: string;
  className?: string;
  /** The picture shown before it plays, when that isn't <name>.jpg. */
  poster?: string;
  /** Called when the recording ends; without it the recording loops. */
  onEnded?: () => void;
  /** Seconds at which the phone gives a short buzz (the lock screen's notifications). */
  buzzAt?: readonly number[];
  /** Play only from here to here, in seconds. */
  part?: readonly [number, number];
  /** Something else has its place for now. It starts over afterwards. */
  resting?: boolean;
}

export default function PhoneClip({ name, label, className, poster = clipPoster(name), onEnded, buzzAt, part, resting = false }: PhoneClipProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [inView, setInView] = useState(false);
  /** The visitor's own choice wins over scrolling in and out of view. */
  const [choice, setChoice] = useState<'play' | 'pause' | null>(null);
  const lastTime = useRef(0);
  const rested = useRef(false);
  const fullScreen = useFullScreen(videoRef, () => {
    setChoice('play');
    void videoRef.current?.play()?.catch(() => {});
  });

  const running = (choice ? choice === 'play' : !reduceMotion) && !resting && !fullScreen.watching;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || typeof IntersectionObserver === 'undefined') return;
    // React sets `muted` too late for some browsers' autoplay rules.
    video.muted = true;
    const io = new IntersectionObserver((entries) => setInView(entries[entries.length - 1].isIntersecting), { threshold: 0.3 });
    io.observe(video);
    return () => io.disconnect();
  }, [name]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (rested.current && !resting) video.currentTime = part?.[0] ?? 0;
    rested.current = resting;
    if (inView && running) void video.play()?.catch(() => {});
    else video.pause();
  }, [name, inView, running, resting, part]);

  const toggle = () => {
    setChoice(playing ? 'pause' : 'play');
    // Straight from the click, for browsers that won't start it any other way.
    if (!playing) void videoRef.current?.play()?.catch(() => {});
  };

  const onTime = () => {
    const t = videoRef.current?.currentTime ?? 0;
    if (part && t >= part[1]) onEnded?.();
    if (!reduceMotion && buzzAt?.some((at) => lastTime.current < at && t >= at)) {
      phoneRef.current?.animate?.(
        [0, -1.1, 1.1, -0.8, 0.8, 0].map((deg) => ({ transform: `rotate(${deg}deg)` })),
        { duration: 340, easing: 'linear' },
      );
    }
    lastTime.current = t;
  };

  return (
    <div className={cn('ap-phone', className)}>
      <div ref={phoneRef} className="ap-phone__body">
        <div className="ap-phone__screen">
          <video
            key={name}
            ref={videoRef}
            src={clipSrc(name)}
            poster={poster}
            width={600}
            height={1304}
            aria-label={label}
            muted
            playsInline
            preload="none"
            loop={!onEnded}
            onLoadedMetadata={part ? (e) => { e.currentTarget.currentTime = part[0]; } : undefined}
            onEnded={onEnded}
            onTimeUpdate={buzzAt || part ? onTime : undefined}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
        </div>
      </div>
      <div className="ap-phone__buttons">
        <button type="button" onClick={fullScreen.open} aria-label="Watch the recording full screen">
          <Maximize2 aria-hidden />
        </button>
        <button type="button" onClick={toggle} aria-label={playing ? 'Pause the recording' : 'Play the recording'}>
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        </button>
      </div>
      {fullScreen.viewer}
    </div>
  );
}
