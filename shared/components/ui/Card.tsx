import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@shared/lib/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  surface?: 'ivory' | 'linen' | 'espresso';
  padded?: boolean;
}

const surfaceClasses = {
  ivory: 'bg-ivory border border-espresso/10 text-espresso',
  linen: 'bg-linen/75 border border-espresso/10 text-espresso',
  espresso: 'bg-espresso border border-espresso text-ivory',
};

export function Card({
  children,
  surface = 'ivory',
  padded = true,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl transition-shadow duration-300 shadow-[var(--shadow-card)]',
        surfaceClasses[surface],
        padded && 'p-6 sm:p-7',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
