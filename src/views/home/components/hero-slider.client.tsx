'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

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
    <div
      className="relative min-w-0 overflow-hidden rounded-2xl"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        className={`grid auto-cols-[100%] grid-flow-col snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${isSide ? 'absolute inset-0' : ''}`}
      >
        {usableSlides.map((slide, index) => (
          <Link
            key={`${variant}-${slide.id}`}
            href={slide.href || '#'}
            tabIndex={index === active ? 0 : -1}
            aria-hidden={index !== active}
            aria-label={`${label}، اسلاید ${index + 1} از ${usableSlides.length}`}
            className="relative block w-full snap-start overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            style={ratio ? { aspectRatio: ratio } : { height: '100%' }}
          >
            <HeroSlideArt
              src={variant === 'main' ? slide.desktopSrc : slide.mobileSrc}
              kind={art}
              alt={slide.alt}
              onError={() => {
                setFailedIds((current) => new Set(current).add(slide.id));
              }}
            />
          </Link>
        ))}
      </div>

      {usableSlides.length > 1 ? (
        <div className="absolute inset-x-0 bottom-1.5 z-10 flex justify-center gap-1.5 min-[900px]:bottom-2.5">
          {usableSlides.map((slide, index) => (
            <button
              key={`${variant}-dot-${slide.id}`}
              type="button"
              aria-label={`رفتن به اسلاید ${index + 1} در ${label}`}
              aria-current={index === active}
              onClick={() => goTo(index)}
              className={`h-1.5 rounded-full border-0 p-0 shadow-[0_1px_3px_rgba(0,0,0,.18)] transition-[width,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${index === active ? 'w-4 bg-white min-[900px]:w-[22px]' : 'w-1.5 bg-white/55 min-[900px]:w-2 min-[900px]:h-2'}`}
            />
          ))}
        </div>
      ) : null}
    </div>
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
    <div className="w-full">
      <HeroPreload desktop={desktopSlides[0]} mobile={mobileSlides[0]} />

      {mobileSlides.length ? (
        <div className="min-[900px]:hidden">
          <HeroCarousel slides={mobileSlides} variant="phone" />
        </div>
      ) : null}

      {desktopSlides.length ? (
        <div
          className={`hidden items-stretch min-[900px]:grid min-[900px]:gap-5 min-[1200px]:gap-6 ${hasSideRail ? 'min-[900px]:grid-cols-[minmax(0,67fr)_minmax(0,33fr)]' : 'min-[900px]:grid-cols-1'}`}
        >
          <HeroCarousel slides={desktopSlides} variant="main" />
          {hasSideRail ? <HeroCarousel slides={sideSlides} variant="side" /> : null}
        </div>
      ) : null}
    </div>
  );
}
