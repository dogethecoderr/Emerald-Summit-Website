// Archie the dragon with a speech bubble. He hops in and breathes, and his
// words type themselves out. Used by the sign-up questions. The app's
// version is lib/widgets/archie_says.dart.
import { useEffect, useState } from 'react';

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

/** Archie beside his bubble. */
export default function ArchieSays({ text, ready = true }: { text: string; ready?: boolean }) {
  return (
    <div className="flex items-end gap-2">
      <style>{ARCHIE_CSS}</style>
      <img
        src="/archie.png"
        alt="Archie"
        width={104}
        height={104}
        style={{ width: 104, height: 104 }}
        className="archie-hop shrink-0 select-none"
        draggable={false}
      />
      <p
        className="relative mb-8 flex-1 rounded-[18px] rounded-bl-[4px] border-2 border-border bg-card px-4 py-3.5 text-[17px] font-semibold leading-snug"
        aria-live="polite"
      >
        <Typed text={text} ready={ready} />
      </p>
    </div>
  );
}

// The hop and breath, as in the app. Still under reduced motion.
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
@media (prefers-reduced-motion: reduce) {
  .archie-hop { animation: none; }
}
`;
