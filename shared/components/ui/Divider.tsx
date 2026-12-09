import { cn } from '@shared/lib/cn';

interface DividerProps {
  className?: string;
  label?: string;
}

export function Divider({ className, label }: DividerProps) {
  if (label) {
    return (
      <div className={cn('flex items-center gap-4', className)}>
        <span className="h-px flex-1 bg-espresso/15" />
        <span className="text-[11px] font-medium tracking-[0.2em] text-caramel uppercase">
          {label}
        </span>
        <span className="h-px flex-1 bg-espresso/15" />
      </div>
    );
  }

  return <hr className={cn('border-t border-espresso/12', className)} />;
}
