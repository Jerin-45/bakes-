import { cn } from '@shared/lib/cn';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'space-y-3',
        align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl',
        className
      )}
    >
      {eyebrow && (
        <p className="text-xs font-semibold tracking-[0.22em] text-caramel uppercase">{eyebrow}</p>
      )}
      <h2 className="font-serif text-3xl font-semibold leading-tight text-espresso sm:text-4xl">
        {title}
      </h2>
      {description && (
        <p className="text-sm leading-relaxed text-espresso/75 sm:text-base">{description}</p>
      )}
    </div>
  );
}
