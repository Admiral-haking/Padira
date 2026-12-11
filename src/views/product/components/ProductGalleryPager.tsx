'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

import type { ProductVariantMedia } from '../data';
import { getThumbnailSource } from './view-client-helpers';

type ProductGalleryPagerProps = {
  title: string;
  media: ProductVariantMedia[];
  onOpen: (index: number) => void;
};

/** Mobile image strip with native swipe scrolling and a compact dot pager. */
export default function ProductGalleryPager({ title, media, onOpen }: ProductGalleryPagerProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const width = track.clientWidth || 1;
        setActive(Math.round(Math.abs(track.scrollLeft) / width));
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener('scroll', onScroll);
    };
  }, [media.length]);

  return (
    <div className="flex flex-col gap-2.5">
      <div
        ref={trackRef}
        role="group"
        aria-label={`تصاویر ${title}`}
        className="mx-auto flex aspect-[5/6] w-full max-w-[600px] snap-x snap-mandatory overflow-x-auto bg-muted/50 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {media.map((item, index) => (
          <button
            key={`${item.id}-${index}`}
            type="button"
            onClick={() => onOpen(index)}
            aria-label={`بزرگ‌نمایی تصویر ${index + 1} از ${media.length}`}
            className="relative w-full shrink-0 snap-center cursor-zoom-in border-0 bg-transparent p-0"
          >
            <Image
              alt={index === 0 ? title : ''}
              src={item.fullUrl ?? getThumbnailSource(item)}
              fill
              priority={index === 0}
              sizes="100vw"
              className="object-contain"
              style={{ padding: 'clamp(2px, 1vw, 8px)' }}
            />
          </button>
        ))}
      </div>

      {media.length > 1 ? (
        <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
          {media.map((item, index) => (
            <span
              key={`dot-${item.id}-${index}`}
              className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                index === active ? 'w-[18px] bg-accent' : 'w-1.5 bg-border'
              }`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
