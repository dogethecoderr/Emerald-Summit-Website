// Archie the dragon with a speech bubble. He hops in and breathes, and his
// words type themselves out. Used by the sign-in page and the sign-up
// questions, so the two read as one conversation. The app's version is
// lib/widgets/archie_says.dart.
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** The words, typed out once `ready`. The whole text is laid out from the start so the bubble doesn't grow. */
function Typed({ text, ready }: { text: string; ready: boolean }) {
  const still = reduceMotion();
  const [shown, setShown] = useState(still ? text.length : 0);
  useEffect(() => {
    if (still) return setShown(text.length);
    setShown(0);
    if (!ready) return;
    let n = 0;
    let timer = 0;
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        n += 1;
        setShown(n);
        if (n >= text.length) window.clearInterval(timer);
      }, 18);
    }, 180);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [text, still, ready]);
  return (
    <>
      <span>{text.slice(0, shown)}</span>
      <span className="text-transparent">{text.slice(shown)}</span>
    </>
  );
}

/**
 * `big` stands Archie in the middle with the bubble over his head (the first
 * sign-in screen); otherwise he is beside it (every question after that).
 */
export default function ArchieSays({ text, ready = true, big = false }: { text: string; ready?: boolean; big?: boolean }) {
  const size = big ? 168 : 104;
  return (
    <div className={big ? 'flex flex-col items-center' : 'flex items-end gap-2'}>
      <style>{ARCHIE_CSS}</style>
      <img
        src="/archie.png"
        alt="Archie"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={cn('archie-hop shrink-0 select-none', big && 'order-2')}
        draggable={false}
      />
      <p
        className={cn(
          'relative rounded-[18px] border-2 border-border bg-card px-4 text-[17px] font-semibold leading-snug',
          big
            ? 'archie-bubble-over order-1 mb-3 py-3 text-center'
            : 'mb-8 flex-1 rounded-bl-[4px] py-3.5',
        )}
        aria-live="polite"
      >
        <Typed text={text} ready={ready} />
      </p>
    </div>
  );
}

// The hop and breath, as in the app, and the bubble's tail. Still under reduced motion.
const ARCHIE_CSS = `
@keyframes archie-hop {
  0% { transform: translateY(24px) scale(0.85); opacity: 0; }
  45% { transform: translateY(-6px) scale(1.03); opacity: 1; }
  70% { transform: translateY(2px) scale(0.99); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes archie-breathe {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-3px) scale(1.02); }
}
.archie-hop {
  transform-origin: bottom center;
  animation: archie-hop 620ms cubic-bezier(0.34, 1.56, 0.64, 1) both, archie-breathe 2400ms ease-in-out 620ms infinite;
}
.archie-bubble-over::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -8px;
  width: 14px;
  height: 14px;
  background: hsl(var(--card));
  border: solid hsl(var(--border));
  border-width: 0 2px 2px 0;
  transform: translateX(-50%) rotate(45deg);
}
@media (prefers-reduced-motion: reduce) {
  .archie-hop { animation: none; }
}
`;
