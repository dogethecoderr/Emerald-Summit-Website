// The loading screen for a whole page: while a page's file downloads
// (PageRouteBoundary) and while a signed-in account loads (Home, profile setup,
// BeAMentor). Instead of an empty screen it shows the Summit logo with the six
// disciplines' colours circling it and a "Did you know?" fact about the Summit
// or Emerald High, changing every few seconds.
//
// It fades in after a short delay, so a quick load never flashes it. If loading
// runs long (a slow connection, or something stuck), it says so and offers
// Reload, so nobody is left staring at a screen that never changes.
import { useEffect, useState } from 'react';
import SummitLogo from './SummitLogo';
import { Button } from './ui/button';
import { VERSE_VIBES } from '../models/verseVibes';
import { LOADING_FACTS, firstFactIndex } from '../models/loadingFacts';

/** How long each fact stays up. */
export const FACT_MS = 5000;
/** After this long, offer Reload. */
export const SLOW_MS = 15000;

const DOT_COLORS = ['techverse', 'ventureverse', 'biosphere', 'novasphere', 'civicverse', 'imaginex']
  .map((id) => VERSE_VIBES[id]?.accent)
  .filter((c): c is string => Boolean(c));

export default function FunFactLoader({ label = 'Loading' }: { label?: string }) {
  const [index, setIndex] = useState(firstFactIndex);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const facts = window.setInterval(() => setIndex((i) => (i + 1) % LOADING_FACTS.length), FACT_MS);
    const late = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      window.clearInterval(facts);
      window.clearTimeout(late);
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <div role="status" aria-live="polite" className="es-loader flex max-w-md flex-col items-center text-center">
        <span className="sr-only">{label}…</span>
        <div className="relative h-28 w-28" aria-hidden>
          <div className="es-loader__ring absolute inset-0">
            {DOT_COLORS.map((color, i) => (
              <span
                key={color}
                className="absolute left-1/2 top-1/2 h-2.5 w-2.5 rounded-full"
                style={{
                  background: color,
                  boxShadow: `0 0 10px ${color}`,
                  transform: `rotate(${(360 / DOT_COLORS.length) * i}deg) translateY(-52px) translate(-50%, -50%)`,
                  transformOrigin: '0 0',
                }}
              />
            ))}
          </div>
          <div className="es-loader__logo absolute inset-[18px]">
            <SummitLogo className="drop-shadow-md" />
          </div>
        </div>
        <p className="mt-7 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
          Did you know?
        </p>
        <p key={index} className="es-loader__fact mt-2 min-h-[3.5rem] text-base leading-relaxed text-foreground/90">
          {LOADING_FACTS[index]}
        </p>
        {slow && (
          <div className="mt-6 space-y-3">
            <p className="text-sm text-muted-foreground">This is taking longer than usual. Reloading usually fixes it.</p>
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
              Reload page
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
