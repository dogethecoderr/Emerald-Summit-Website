// A bio cut to a few lines, with See more / See less only when it is cut off.
// On the expert cards (session/SessionExperts.tsx) and Home's About the app
// (home/AboutSections.tsx).
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

export default function ClampedText({ text, clamp, className, buttonClassName, buttonStyle, name }: {
  text: string;
  /** The Tailwind line-clamp class or classes it is cut with. */
  clamp: string;
  className?: string;
  buttonClassName?: string;
  buttonStyle?: CSSProperties;
  /** Whose text it is, read out after See more where several sit together. */
  name?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => { if (!expanded) setCut(el.scrollHeight > el.clientHeight + 1); };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [text, expanded]);
  return (
    <>
      <p ref={ref} className={cn('whitespace-pre-line', className, !expanded && clamp)}>{text}</p>
      {(cut || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={cn('mt-1 text-[13px] font-semibold underline-offset-4 hover:underline', buttonClassName)}
          style={buttonStyle}
        >
          {expanded ? 'See less' : 'See more'}
          {name && <span className="sr-only"> about {name}</span>}
        </button>
      )}
    </>
  );
}
