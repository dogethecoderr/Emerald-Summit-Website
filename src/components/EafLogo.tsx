import { cn } from '@/lib/utils';

/**
 * EHS Academic Foundation seal (navy ring, green EAF, "Empathy | Academics |
 * Fellowship"). Cropped from the foundation's artwork to a 512px square on
 * white, at public/brand/eaf-logo.png; show it inside a white circle. Links to
 * the foundation's website, so never put it inside another link.
 */
export default function EafLogo({ className }: { className?: string }) {
  return (
    <a
      href="https://www.ehsacademics.org/home"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="EHS Academic Foundation website (opens in a new tab)"
      className={cn('block h-full w-full rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary', className)}
    >
      <img
        src="/brand/eaf-logo.png"
        alt=""
        draggable={false}
        className="block h-full w-full object-contain"
      />
    </a>
  );
}
