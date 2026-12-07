'use client';
import { useEffect, useMemo, useState } from 'react';
import { getImageProps } from 'next/image';
import useRequestCache from '@/hooks/use-request-cache';
import { SlideItem, FALLBACK_SRC, fetcher } from './instagram-banner.client';

export function useInstagramBannerCarouselController({
  initialSlides,
}: {
  initialSlides?: SlideItem[];
}) {
  const hasInitial = Boolean(initialSlides && initialSlides.length);
  const { data, error, isLoading } = useRequestCache('/api/slides', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
    fallbackData: initialSlides ? { data: initialSlides } : undefined,
    // Slides come from SSR; don't fire a redundant /api/slides fetch on load that
    // competes with the LCP image for bandwidth. They refresh via ISR/revalidate.
    revalidateOnMount: hasInitial ? false : undefined,
    revalidateIfStale: hasInitial ? false : true,
  });
  const [index, setIndex] = useState(0);

  const items = useMemo<SlideItem[]>(() => {
    const list = data?.data ?? [];
    return list.filter((slide) => {
      const hasMedia = Boolean(slide.mediaDesktopId || slide.mediaMobileId || slide.mediaId);
      const isHero = !slide.placement || slide.placement === 'home-hero';
      return slide.active !== false && isHero && hasMedia && Boolean(slide.href);
    });
  }, [data?.data]);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [items.length]);

  useEffect(() => {
    if (index >= items.length) {
      setIndex(0);
    }
  }, [index, items.length]);

  const active = items[index] ?? null;
  const desktopId = active?.mediaDesktopId || active?.mediaId || active?.mediaMobileId || '';
  const mobileId = active?.mediaMobileId || active?.mediaDesktopId || active?.mediaId || '';
  const desktopSrc = desktopId ? '/api/media/' + desktopId + '?type=original' : FALLBACK_SRC;
  // The banner is the mobile LCP element. Serve the pre-resized `mobile` variant
  // (not the multi-MB `original`) so the largest paint downloads far fewer bytes —
  // Lighthouse and Google index mobile-first, so this is the highest-impact fix.
  // w=414 keeps the shipped mobile LCP byte budget (guarded by seo-build-guards)
  // and must stay in sync with the ReactDOM.preload URL in instagram-banner.tsx.
  const mobileSrc = mobileId ? '/api/media/' + mobileId + '?type=mobile&w=414' : desktopSrc;
  const href = active?.href || '/store';

  const common = {
    alt: active ? 'slide-' + active.id : 'home-banner',
    sizes: '100vw',
  };

  // Desktop keeps Next's optimizer (the original is large and desktops vary).
  const {
    props: { srcSet: desktopSrcSet },
  } = getImageProps({
    ...common,
    src: desktopSrc,
    width: 1920,
    height: 720,
    quality: 75,
  });

  // Mobile is the LCP path: serve the pre-resized `mobile` WebP variant DIRECTLY,
  // bypassing the /_next/image optimizer round-trip (fetch from GridFS + resize),
  // which was the dominant delay before the largest paint on phones.
  const mobileSrcSet = mobileSrc;
  const rest = { src: mobileSrc, sizes: '100vw', width: 1200, height: 675 };

  const hasDots = items.length > 1;

  return {
    initialSlides,
    data,
    error,
    isLoading,
    index,
    setIndex,
    items,
    active,
    desktopId,
    mobileId,
    desktopSrc,
    mobileSrc,
    href,
    common,
    desktopSrcSet,
    mobileSrcSet,
    rest,
    hasDots,
  };
}
