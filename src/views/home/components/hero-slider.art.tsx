'use client';

import { Box } from '@mui/material';

/**
 * Hero artwork, sized by the browser instead of by us.
 *
 * These widths hit `/api/media`'s `?w=` resize, which re-encodes the *original*
 * (preserved up to the processing limit on upload) to WebP q88 and caches it immutably — so each
 * width is rendered once and then served from cache.
 *
 * Three shapes, because the hero has three boxes: the wide 48:13 desktop
 * column, the narrow ~1.8:1 column beside it, and the full-width phone hero.
 * The last two both take the mobile artwork — a 1080x608 export is almost
 * exactly the narrow column's ratio.
 */
const ART_WIDTHS = {
  main: [960, 1280, 1920],
  side: [480, 720, 1080],
  phone: [480, 768, 1080],
} as const;

const ART_SIZES = {
  main: '67vw',
  side: '33vw',
  phone: '100vw',
} as const;

export type HeroArtKind = keyof typeof ART_WIDTHS;

/** `base` already carries `?type=original`, so the width is an extra param. */
export function heroArtSrcSet(base: string, kind: HeroArtKind): string {
  return ART_WIDTHS[kind].map((width) => `${base}&w=${width} ${width}w`).join(', ');
}

export function heroArtSrc(base: string, kind: HeroArtKind): string {
  const widths = ART_WIDTHS[kind];
  return `${base}&w=${widths[widths.length - 1]}`;
}

export function heroArtSizes(kind: HeroArtKind): string {
  return ART_SIZES[kind];
}

export default function HeroSlideArt({
  src,
  kind,
  alt,
  onError,
}: {
  src: string;
  kind: HeroArtKind;
  alt?: string;
  onError?: () => void;
}) {
  return (
    <Box
      component="img"
      src={heroArtSrc(src, kind)}
      srcSet={heroArtSrcSet(src, kind)}
      sizes={ART_SIZES[kind]}
      alt={alt ?? 'بنر لوازم قنادی پادیرا'}
      // Every frame is lazy, the first one included. The phone track and the
      // desktop track are both in the DOM with one of them `display: none`, and
      // an eager image downloads even inside a hidden box — so eagerness here
      // would cost every visitor a full banner they never see. The first frame
      // of the *matching* track is preloaded from a `media`-scoped <link>
      // instead, which the preload scanner resolves per viewport.
      loading="lazy"
      decoding="async"
      onError={onError}
      sx={{
        position: 'absolute',
        inset: 0,
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: 'contain',
      }}
    />
  );
}
