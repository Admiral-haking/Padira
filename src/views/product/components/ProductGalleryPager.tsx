'use client';

import { Box, Stack } from '@mui/material';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

import type { ProductVariantMedia } from '../data';
import { getThumbnailSource } from './view-client-helpers';

type ProductGalleryPagerProps = {
  title: string;
  media: ProductVariantMedia[];
  onOpen: (index: number) => void;
};

/**
 * Mobile gallery: a swipeable, scroll-snapped strip with a dot pager.
 *
 * Replaces the thumbnail row the desktop layout used to share with mobile, where
 * 54px thumbs under a full-width image were both a small tap target and a second
 * thing to scroll. Paging is CSS scroll-snap rather than a JS carousel, so it
 * keeps native momentum and costs no library.
 */
export default function ProductGalleryPager({ title, media, onOpen }: ProductGalleryPagerProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);

  // Derive the dot from real scroll position instead of tracking swipe events —
  // this stays correct for momentum scrolling and programmatic jumps alike.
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
    <Stack spacing={1.25}>
      <Box
        ref={trackRef}
        role="group"
        aria-label={`تصاویر ${title}`}
        sx={{
          display: 'flex',
          width: '100%',
          aspectRatio: '5 / 6',
          maxWidth: 600,
          mx: 'auto',
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          borderRadius: 0,
          border: 0,
          bgcolor: 'grey.50',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        {media.map((item, index) => (
          <Box
            key={`${item.id}-${index}`}
            component="button"
            type="button"
            onClick={() => onOpen(index)}
            aria-label={`بزرگ‌نمایی تصویر ${index + 1} از ${media.length}`}
            sx={{
              position: 'relative',
              flex: '0 0 100%',
              scrollSnapAlign: 'center',
              border: 0,
              p: 0,
              bgcolor: 'transparent',
              cursor: 'zoom-in',
            }}
          >
            <Image
              alt={index === 0 ? title : ''}
              src={item.fullUrl ?? getThumbnailSource(item)}
              fill
              priority={index === 0}
              sizes="100vw"
              style={{ objectFit: 'contain', padding: 'clamp(2px, 1vw, 8px)' }}
            />
          </Box>
        ))}
      </Box>

      {media.length > 1 ? (
        <Stack direction="row" gap={0.75} justifyContent="center" aria-hidden>
          {media.map((item, index) => (
            <Box
              key={`dot-${item.id}-${index}`}
              sx={{
                width: index === active ? 18 : 6,
                height: 6,
                borderRadius: 3,
                bgcolor: index === active ? 'secondary.main' : 'divider',
                transition: 'width 180ms ease, background-color 180ms ease',
              }}
            />
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
}
