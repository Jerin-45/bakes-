import { useState, type ImgHTMLAttributes } from 'react';
import { Skeleton } from '@shared/components/ui/Skeleton';
import { cn } from '@shared/lib/cn';

interface ImageWithSkeletonProps extends ImgHTMLAttributes<HTMLImageElement> {
  wrapperClassName?: string;
  skeletonClassName?: string;
}

export function ImageWithSkeleton({
  src,
  alt,
  className,
  wrapperClassName,
  skeletonClassName,
  ...props
}: ImageWithSkeletonProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  return (
    <div className={cn('relative overflow-hidden bg-linen', wrapperClassName)}>
      {!loaded && !errored && (
        <Skeleton
          className={cn('absolute inset-0 h-full w-full rounded-none', skeletonClassName)}
        />
      )}
      {!errored ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={cn(
            'h-full w-full object-cover transition-all duration-500',
            loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]',
            className
          )}
          {...props}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-linen px-4 text-center text-xs text-espresso/60">
          {alt}
        </div>
      )}
    </div>
  );
}
