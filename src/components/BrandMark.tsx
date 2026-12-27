import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import SummitLogo from './SummitLogo';
import { cn } from '@/lib/utils';

/**
 * Clickable "Emerald Summit" wordmark + logo, always routing back to "/".
 * Shared across the landing nav, in-app sidebar, and every auth screen so
 * the logo behaves consistently as a "home" control everywhere it appears.
 */
export default function BrandMark({
  logoClassName = 'h-9 w-9',
  titleClassName = 'text-[15px] font-semibold tracking-tight',
  subtitleClassName = 'text-[11px] text-muted-foreground',
  textWrapperClassName = 'leading-tight',
  gap = 'gap-2.5',
  subtitle = 'Emerald Academic Foundation',
  showSubtitle = true,
  className,
  logoProps,
}: {
  logoClassName?: string;
  titleClassName?: string;
  subtitleClassName?: string;
  textWrapperClassName?: string;
  gap?: string;
  subtitle?: ReactNode;
  showSubtitle?: boolean;
  className?: string;
  /** Extra attributes for the logo box (the landing nav marks it as the Summit '27 intro's landing spot). */
  logoProps?: Record<`data-${string}`, string>;
}) {
  return (
    <Link
      to="/"
      aria-label="Emerald Summit, back to home"
      className={cn('group flex items-center', gap, className)}
    >
      <div
        {...logoProps}
        className={cn(
          'shrink-0 transition-transform duration-200 group-hover:scale-105',
          logoClassName,
        )}
      >
        <SummitLogo />
      </div>
      <div className={textWrapperClassName}>
        <div className={cn('font-display', titleClassName)}>Emerald Summit</div>
        {showSubtitle && <div className={subtitleClassName}>{subtitle}</div>}
      </div>
    </Link>
  );
}
