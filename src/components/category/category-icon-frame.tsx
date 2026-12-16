'use client';

import { cn } from '@/lib/utils';
import OptimizedImage from '@/components/image';

type CategoryIconFrameProps = {
  name?: string | null;
  src?: string | null;
  size?: number;
  imageSizes?: string;
  className?: string;
  priority?: boolean;
};

export default function CategoryIconFrame({
  name,
  src,
  size,
  imageSizes = '(max-width: 1023px) 58px, 138px',
  className,
  priority = false,
}: CategoryIconFrameProps) {
  const fallbackLabel = name?.trim().charAt(0) || '•';

  return (
    <div
      className={cn(
        'relative isolate grid shrink-0 place-items-center overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/10 via-card to-card text-muted-foreground shadow-sm transition-[transform,border-color,box-shadow] duration-150 after:absolute after:inset-[8%] after:z-0 after:rounded-xl after:bg-background/70 hover:border-primary hover:shadow-md active:scale-[.97] motion-reduce:transition-none',
        className,
      )}
      style={size ? { width: size, height: size } : undefined}
    >
      {src ? (
        <OptimizedImage
          src={src}
          alt={name ?? ''}
          fill
          priority={priority}
          loading={priority ? undefined : 'lazy'}
          sizes={imageSizes}
          containerStyle={{
            backgroundColor: 'transparent',
            borderRadius: 0,
            zIndex: 1,
          }}
          style={{
            objectFit: 'contain',
            padding: '3%',
            mixBlendMode: 'multiply',
            transform: 'scale(1.08)',
          }}
        />
      ) : (
        <span className="relative z-10 grid size-[58%] aspect-square place-items-center rounded-full bg-primary text-2xl font-black text-primary-foreground lg:text-[38px]">
          {fallbackLabel}
        </span>
      )}
    </div>
  );
}
