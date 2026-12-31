// The Summit's socials: the YouTube playlist's thumbnail beside both handles.
// On wide screens it is a card that comes in at the bottom right once the reader
// scrolls a little, and can be closed; narrower, a card would cover the text, so
// it stays in the hero, under EAF.
import { useEffect, useState } from 'react';
import { Instagram, X, Youtube } from '@/components/icons';
import { INSTAGRAM_URL, YOUTUBE_PLAYLIST_URL, YOUTUBE_URL } from '../models/summitFacts';

const SOCIALS = [
  { label: 'Instagram', handle: '@emeraldsummit27', url: INSTAGRAM_URL, icon: Instagram },
  { label: 'YouTube', handle: '@ehsacademics', url: YOUTUBE_URL, icon: Youtube },
];

/** How far down, in pixels, the card comes in. */
const SHOW_AFTER = 120;

export function FollowUs() {
  return (
    <div className="lp-follow">
      <a className="lp-follow__playlist" href={YOUTUBE_PLAYLIST_URL} target="_blank" rel="noopener noreferrer">
        <img src="/socials/playlist.jpg" alt="" width={300} height={537} />
        <span className="lp-follow__play" aria-hidden />
        <span className="sr-only">Watch the Emerald Summit '27 videos on YouTube (opens in a new tab)</span>
      </a>
      <div>
        <p>Follow us</p>
        <ul aria-label="Follow us">
          {SOCIALS.map(({ label, handle, url, icon: Icon }) => (
            <li key={label}>
              <a href={url} target="_blank" rel="noopener noreferrer">
                <Icon aria-hidden /> <span className="sr-only">{label} </span><span>{handle}</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function FollowUsCard() {
  const [scrolled, setScrolled] = useState(false);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > SHOW_AFTER);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!scrolled || closed) return null;
  return (
    <aside className="lp-follow-card" aria-label="Follow the Summit">
      <FollowUs />
      <button type="button" aria-label="Close" onClick={() => setClosed(true)}><X aria-hidden /></button>
    </aside>
  );
}
