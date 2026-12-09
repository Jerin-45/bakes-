import type { ReactNode } from 'react';
import { cn } from '@shared/lib/cn';

export type BadgeTone = 'linen' | 'caramel' | 'espresso' | 'ivory';

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const toneStyles: Record<BadgeTone, string> = {
  linen: 'bg-linen text-espresso border-espresso/10',
  caramel: 'bg-caramel/15 text-espresso border-caramel/30',
  espresso: 'bg-espresso text-ivory border-espresso',
  ivory: 'bg-ivory text-espresso border-espresso/15',
};

export function Badge({ children, tone = 'linen', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium tracking-wider uppercase',
        toneStyles[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
