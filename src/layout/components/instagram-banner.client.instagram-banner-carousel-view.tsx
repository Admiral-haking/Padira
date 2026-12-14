'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FALLBACK_SRC, DESKTOP_BREAKPOINT } from './instagram-banner.client';

import type { useInstagramBannerCarouselController } from './instagram-banner.client.instagram-banner-carousel-controller';

type Model = ReturnType<typeof useInstagramBannerCarouselController>;

export function renderInstagramBannerCarousel(model: Model) {
  const {
    isLoading,
    index,
    setIndex,
    items,
    active,
    common,
    desktopSrcSet,
    mobileSrcSet,
    rest,
    href,
    hasDots,
  } = model;

  return (
    <div className="w-full py-3">
      <div className="mx-auto w-full max-w-[1200px] px-0 sm:px-4">
        <div className="relative w-full min-h-[min(210px,max(140px,43.75vw))] sm:min-h-[min(250px,max(160px,31.25vw))] md:min-h-[200px]">
          <Link href={href} className="block w-full no-underline">
            <div className="relative aspect-[16/7] min-h-[140px] max-h-[210px] w-full overflow-hidden bg-background sm:aspect-[16/5] sm:min-h-[160px] sm:max-h-[250px] sm:rounded-xl md:aspect-[32/9] md:min-h-[200px] md:max-h-[300px]">
              <picture>
                <source media={DESKTOP_BREAKPOINT} srcSet={desktopSrcSet} />
                <source media="(max-width: 899px)" srcSet={mobileSrcSet} />
                <img
                  {...rest}
                  alt={common.alt}
                  loading="eager"
                  fetchPriority="high"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                    backgroundColor: 'transparent',
                  }}
                />
              </picture>

              {!active && !isLoading ? (
                <img
                  className="absolute inset-0 h-full w-full object-cover"
                  src={FALLBACK_SRC}
                  alt="home-banner"
                />
              ) : null}

              {isLoading && !active ? (
                <div
                  className="absolute inset-0 animate-pulse bg-background/20"
                  aria-hidden="true"
                />
              ) : null}
            </div>
          </Link>

          {hasDots ? (
            <div className="absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-background/80 px-2 py-1 backdrop-blur">
              {items.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`نمایش اسلاید ${idx + 1}`}
                  aria-current={idx === index}
                  onClick={() => setIndex(idx)}
                  className={`h-2 min-w-2 rounded-full transition-[width,opacity] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary ${
                    idx === index
                      ? 'w-[18px] bg-secondary opacity-100'
                      : 'w-2 bg-muted-foreground opacity-45'
                  }`}
                />
              ))}
            </div>
          ) : null}

          {items.length > 1 ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="اسلاید قبلی"
                onClick={() => setIndex((prev) => (prev === 0 ? items.length - 1 : prev - 1))}
                className="absolute right-2 top-1/2 z-10 size-9 -translate-y-1/2 rounded-full border bg-background/80 p-0 text-foreground backdrop-blur hover:bg-background sm:right-3.5"
              >
                <ChevronLeft aria-hidden="true" className="size-5" />
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="اسلاید بعدی"
                onClick={() => setIndex((prev) => (prev + 1) % items.length)}
                className="absolute left-2 top-1/2 z-10 size-9 -translate-y-1/2 rounded-full border bg-background/80 p-0 text-foreground backdrop-blur hover:bg-background sm:left-3.5"
              >
                <ChevronRight aria-hidden="true" className="size-5" />
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
