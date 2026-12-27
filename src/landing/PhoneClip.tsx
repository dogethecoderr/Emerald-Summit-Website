// A phone playing a recording of the real app (public/app-media/<name>.mp4,
// silent). It plays only while it's on screen and only downloads once it's
// close. Under reduced motion it waits for the play button.
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play } from '@/components/icons';
import { clipPoster, clipSrc } from '../models/app';
import { cn } from '@/lib/utils';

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
}

export default function PhoneClip({ name, label, className, poster = clipPoster(name), onEnded, buzzAt }: PhoneClipProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  /** The visitor's own choice wins over scrolling in and out of view. */
  const choice = useRef<'play' | 'pause' | null>(null);
  const lastTime = useRef(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || typeof IntersectionObserver === 'undefined') return;
    // React sets `muted` too late for some browsers' autoplay rules.
    video.muted = true;
    const io = new IntersectionObserver(
      ([e]) => {
        const wanted = choice.current ? choice.current === 'play' : !reduceMotion;
        if (e.isIntersecting && wanted) void video.play()?.catch(() => {});
        else video.pause();
      },
      { threshold: 0.3 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [name, reduceMotion]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    choice.current = video.paused ? 'play' : 'pause';
    if (video.paused) void video.play()?.catch(() => {});
    else video.pause();
  };

  const onTime = () => {
    const t = videoRef.current?.currentTime ?? 0;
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
            onEnded={onEnded}
            onTimeUpdate={buzzAt ? onTime : undefined}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
        </div>
      </div>
      <button type="button" className="ap-phone__toggle" onClick={toggle} aria-label={playing ? 'Pause the recording' : 'Play the recording'}>
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
      </button>
    </div>
  );
}
