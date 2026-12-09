import { Link } from 'react-router-dom';
import { cn } from '@shared/lib/cn';

interface BrandLogoProps {
  to?: string;
  tone?: 'dark' | 'light';
  subtitle?: string;
  className?: string;
}

export function BrandLogo({
  to = '/',
  tone = 'dark',
  subtitle = 'Home Bakes',
  className,
}: BrandLogoProps) {
  const isLight = tone === 'light';

  return (
    <Link to={to} className={cn('group inline-flex items-center gap-3', className)}>
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-serif text-lg font-semibold transition-transform duration-200 group-hover:scale-[1.03]',
          isLight
            ? 'border-ivory/25 bg-caramel/25 text-ivory'
            : 'border-espresso/15 bg-linen text-espresso'
        )}
      >
        SF
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-serif text-lg font-semibold tracking-tight sm:text-xl',
            isLight ? 'text-ivory' : 'text-espresso'
          )}
        >
          The Sweet Fix
        </span>
        <span
          className={cn(
            'mt-1 text-[10px] font-medium tracking-[0.24em] uppercase',
            isLight ? 'text-linen/75' : 'text-caramel'
          )}
        >
          {subtitle}
        </span>
      </span>
    </Link>
  );
}
