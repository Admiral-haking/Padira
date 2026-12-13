'use client';

import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type AvatarProps = {
  src?: string | null;
  alt: string;
  fallback: ReactNode;
  imageSizes?: string;
  className?: string;
};

function Avatar({ src, alt, fallback, imageSizes = '40px', className }: AvatarProps) {
  const [failedSource, setFailedSource] = useState<string | null>(null);

  return (
    <span
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-primary-foreground',
        className,
      )}
    >
      {src && failedSource !== src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={imageSizes}
          unoptimized
          onError={() => setFailedSource(src)}
          className="object-cover"
        />
      ) : (
        <span role="img" aria-label={alt} className="leading-none">
          {fallback}
        </span>
      )}
    </span>
  );
}

export { Avatar };
