'use client';

import { Box, Stack } from '@mui/material';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import { SURFACE_CARD_RADIUS } from '@/theme/surface-tokens';
import { SLIDE_PLACEMENTS } from '@/content/slide-placements';
import HeroSlideArt, {
  heroArtSizes,
  heroArtSrc,
  heroArtSrcSet,
  type HeroArtKind,
} from './hero-slider.art';

export type HeroSlide = {
  id: string;
  href: string;
  desktopSrc: string;
  mobileSrc: string;
  alt?: string;
};

/** The `md` breakpoint, where the hero switches between its two layouts. */
const HERO_BREAKPOINT = SLIDE_PLACEMENTS['home-hero'].breakpoint;
const DESKTOP_QUERY = `(min-width: ${HERO_BREAKPOINT}px)`;
const MOBILE_QUERY = `(max-width: ${HERO_BREAKPOINT - 0.05}px)`;

/**
 * Box ratios match the artwork the `home-hero` placement asks operators to
 * export (2880x780 desktop, 1080x608 mobile), so a correctly sized banner fills
 * its box edge to edge with no letterboxing. The narrow desktop column gets no
 * ratio of its own — see `HeroCarousel`.
 */
const HERO_MAIN_RATIO = '48 / 13';
const HERO_PHONE_RATIO = '135 / 76';

type CarouselVariant = 'main' | 'side' | 'phone';

const VARIANTS: Record<
  CarouselVariant,
  { label: string; art: HeroArtKind; delay: number; ratio?: string }
> = {
  main: { label: 'اسلایدر اصلی', art: 'main', delay: 6000, ratio: HERO_MAIN_RATIO },
  side: { label: 'اسلایدر پیشنهادها', art: 'side', delay: 6800 },
  phone: { label: 'اسلایدر اصلی', art: 'phone', delay: 6000, ratio: HERO_PHONE_RATIO },
};

function HeroCarousel({ slides, variant }: { slides: HeroSlide[]; variant: CarouselVariant }) {
  const { label, art, delay, ratio } = VARIANTS[variant];
  const isSide = variant === 'side';
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const usableSlides = slides.filter((slide) => !failedIds.has(slide.id));

  useEffect(() => {
    const sync = () => setPageVisible(document.visibilityState === 'visible');
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useEffect(() => {
    if (active >= usableSlides.length) setActive(0);
  }, [active, usableSlides.length]);

  const goTo = useCallback((index: number) => {
    const track = trackRef.current;
    const target = track?.children[index] as HTMLElement | undefined;
    if (!track || !target) return;
    const trackRect = track.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const rtl = getComputedStyle(track).direction === 'rtl';
    track.scrollBy({
      left: rtl ? targetRect.right - trackRect.right : targetRect.left - trackRect.left,
      behavior: 'smooth',
    });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const index = Array.prototype.indexOf.call(track.children, entry.target);
          if (index >= 0) setActive(index);
        }),
      { root: track, threshold: 0.6 },
    );
    Array.from(track.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [usableSlides.length]);

  useEffect(() => {
    if (
      paused ||
      !pageVisible ||
      usableSlides.length < 2 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const timer = window.setInterval(() => goTo((active + 1) % usableSlides.length), delay);
    return () => window.clearInterval(timer);
  }, [active, delay, goTo, pageVisible, paused, usableSlides.length]);

  if (usableSlides.length === 0) return null;

  return (
    <Box
      sx={{
        position: 'relative',
        minWidth: 0,
        overflow: 'hidden',
        borderRadius: SURFACE_CARD_RADIUS + 0.5,
      }}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <Box
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        sx={{
          display: 'grid',
          gridAutoFlow: 'column',
          gridAutoColumns: '100%',
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          overscrollBehaviorInline: 'contain',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          // Taking the side track out of flow is what keeps the two desktop
          // columns the same height: it then contributes no intrinsic height,
          // the grid row is sized by the main column alone, and the side
          // stretches into it. Its old `1 / 1` made it ~180px taller than the
          // main column and left that much empty space under the main slider.
          ...(isSide ? { position: 'absolute', inset: 0 } : null),
        }}
      >
        {usableSlides.map((slide, index) => (
          <Box
            key={`${variant}-${slide.id}`}
            component={Link}
            href={slide.href || '#'}
            tabIndex={index === active ? 0 : -1}
            aria-hidden={index !== active}
            aria-label={`${label}، اسلاید ${index + 1} از ${usableSlides.length}`}
            sx={{
              scrollSnapAlign: 'start',
              position: 'relative',
              display: 'block',
              width: '100%',
              ...(ratio ? { aspectRatio: ratio } : { height: '100%' }),
              overflow: 'hidden',
              bgcolor: 'grey.100',
            }}
          >
            <HeroSlideArt
              src={variant === 'main' ? slide.desktopSrc : slide.mobileSrc}
              kind={art}
              alt={slide.alt}
              onError={() => {
                setFailedIds((current) => new Set(current).add(slide.id));
              }}
            />
          </Box>
        ))}
      </Box>

      {usableSlides.length > 1 ? (
        <Stack
          direction="row"
          gap={0.75}
          justifyContent="center"
          sx={{ position: 'absolute', insetInline: 0, bottom: { xs: 6, md: 10 } }}
        >
          {usableSlides.map((slide, index) => (
            <Box
              key={`${variant}-dot-${slide.id}`}
              component="button"
              type="button"
              aria-label={`رفتن به اسلاید ${index + 1} در ${label}`}
              aria-current={index === active}
              onClick={() => goTo(index)}
              sx={{
                width: index === active ? { xs: 16, md: 22 } : { xs: 6, md: 8 },
                height: { xs: 6, md: 8 },
                p: 0,
                border: 0,
                borderRadius: '999px',
                cursor: 'pointer',
                transition: 'width .2s ease, background-color .2s ease',
                bgcolor: index === active ? 'common.white' : 'rgba(255,255,255,.55)',
                boxShadow: '0 1px 3px rgba(0,0,0,.18)',
              }}
            />
          ))}
        </Stack>
      ) : null}
    </Box>
  );
}

/**
 * Gives the preload scanner the one banner this viewport will actually paint.
 * Both tracks ship in the HTML with one hidden, so every frame is lazy; without
 * these links the LCP image would not start downloading until layout.
 */
function HeroPreload({ desktop, mobile }: { desktop?: HeroSlide; mobile?: HeroSlide }) {
  return (
    <>
      {desktop ? (
        <link
          rel="preload"
          as="image"
          media={DESKTOP_QUERY}
          href={heroArtSrc(desktop.desktopSrc, 'main')}
          imageSrcSet={heroArtSrcSet(desktop.desktopSrc, 'main')}
          imageSizes={heroArtSizes('main')}
          fetchPriority="high"
        />
      ) : null}
      {mobile ? (
        <link
          rel="preload"
          as="image"
          media={MOBILE_QUERY}
          href={heroArtSrc(mobile.mobileSrc, 'phone')}
          imageSrcSet={heroArtSrcSet(mobile.mobileSrc, 'phone')}
          imageSizes={heroArtSizes('phone')}
          fetchPriority="high"
        />
      ) : null}
    </>
  );
}

export default function HeroSliderClient({
  desktopSlides,
  mobileSlides,
}: {
  desktopSlides: HeroSlide[];
  mobileSlides: HeroSlide[];
}) {
  if (!desktopSlides.length && !mobileSlides.length) return null;

  // The narrow column is a second presentation of the desktop rotation. With
  // one slide it would duplicate the same artwork in a square frame, which
  // made a desktop-only slide appear to be a second mobile/square placement.
  const hasSideRail = desktopSlides.length > 1;
  const sideSlides = hasSideRail ? [...desktopSlides.slice(1), desktopSlides[0]] : [];

  return (
    <Box sx={{ width: '100%' }}>
      <HeroPreload desktop={desktopSlides[0]} mobile={mobileSlides[0]} />

      {mobileSlides.length ? (
        <Box sx={{ display: { xs: 'block', md: 'none' } }}>
          <HeroCarousel slides={mobileSlides} variant="phone" />
        </Box>
      ) : null}

      {desktopSlides.length ? (
        <Box
          sx={{
            display: { xs: 'none', md: 'grid' },
            gridTemplateColumns: hasSideRail ? 'minmax(0, 67fr) minmax(0, 33fr)' : 'minmax(0, 1fr)',
            gap: { md: 2.5, lg: 3 },
            alignItems: 'stretch',
          }}
        >
          <HeroCarousel slides={desktopSlides} variant="main" />
          {hasSideRail ? <HeroCarousel slides={sideSlides} variant="side" /> : null}
        </Box>
      ) : null}
    </Box>
  );
}
