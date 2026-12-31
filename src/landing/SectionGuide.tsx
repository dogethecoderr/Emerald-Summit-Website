// A slim row of dots down the right edge of the landing page on wide screens,
// one per section, so readers can see how much there is and where they are. It
// stays away on the first screen and comes in once they scroll past it.
import { useEffect, useState } from 'react';

/** The landing page's sections, top to bottom, by element id. */
export const GUIDE_SECTIONS = [
  { id: 'about', label: 'About' },
  { id: 'join', label: 'Get involved' },
  { id: 'day', label: 'Summit day' },
  { id: 'disciplines', label: 'Disciplines' },
  { id: 'lineup', label: "Who's behind it" },
  { id: 'past', label: 'Previous years' },
  { id: 'faq', label: 'FAQ' },
  { id: 'contact', label: 'Contact' },
];

export default function SectionGuide() {
  const [here, setHere] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setHere(e.target.id === 'top' ? null : e.target.id);
      },
      // A one-pixel line across the middle of the screen, as in LandingNav.
      { rootMargin: '-50% 0px -50% 0px' },
    );
    for (const id of ['top', ...GUIDE_SECTIONS.map((s) => s.id)]) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);

  if (!here) return null;
  return (
    <nav className="lp-guide" aria-label="Sections on this page">
      <ul>
        {GUIDE_SECTIONS.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              aria-current={here === s.id || undefined}
              onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <span>{s.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
