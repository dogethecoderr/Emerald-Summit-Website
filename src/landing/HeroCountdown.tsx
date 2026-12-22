import { useEffect, useState } from 'react';
import { countdownParts } from '../services/summitStatus';
import { SUMMIT_START } from '../models/summitFacts';

/** Days, hours, minutes and seconds until the Summit's doors open, at the top of the landing page. Gone once the day starts. */
export default function HeroCountdown() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const left = countdownParts(SUMMIT_START, now);
  if (!left) return null;
  const two = (n: number) => String(n).padStart(2, '0');
  const units = [
    [String(left.days), left.days === 1 ? 'day' : 'days'],
    [two(left.hours), 'hours'],
    [two(left.minutes), 'min'],
    [two(left.seconds), 'sec'],
  ];
  return (
    <div role="timer" className="lp-countdown" aria-label={`${units[0].join(' ')}, ${left.hours} hours and ${left.minutes} minutes until the Summit`}>
      {units.map(([value, label]) => (
        <div key={label} aria-hidden>
          <span className="lp-countdown__n">{value}</span>
          <span className="lp-countdown__u">{label}</span>
        </div>
      ))}
    </div>
  );
}
