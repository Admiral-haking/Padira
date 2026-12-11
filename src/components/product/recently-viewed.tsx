'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';

import ProductCard, { type ProductCardProps } from '@/components/product';
import { Button } from '@/components/ui/button';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { useHorizontalRail } from '@/hooks/use-horizontal-rail';
import { axiosRequest, safeJson } from '@/utils/axios-request';

/** One row on every breakpoint: about 2 / 3 / 4 / 5 cards. */
const MAX_ITEMS = 10;

/**
 * Shows products viewed in this browser, most recent first. Fresh card data is
 * loaded from the server so prices do not depend on values cached in localStorage.
 */
export default function RecentlyViewed({ excludeId }: { excludeId?: string }) {
  const { ids } = useRecentlyViewed();
  const [products, setProducts] = useState<ProductCardProps[]>([]);
  const { railRef, canGoBack, canGoForward, move } = useHorizontalRail();

  const wanted = ids.filter((id) => id !== excludeId).slice(0, MAX_ITEMS);
  const key = wanted.join(',');

  useEffect(() => {
    if (!key) {
      setProducts([]);
      return;
    }

    let active = true;
    void axiosRequest(`/api/store/products/by-ids?ids=${encodeURIComponent(key)}`)
      .then((response) => safeJson<{ products?: ProductCardProps[] }>(response))
      .then((data) => {
        if (active) setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .catch(() => {
        // Keep this secondary row hidden if loading its fresh product data fails.
      });

    return () => {
      active = false;
    };
  }, [key]);

  const visible = products.slice(0, MAX_ITEMS);
  if (visible.length === 0) return null;

  return (
    <section
      aria-labelledby="recently-viewed-title"
      className="padira-shadcn relative overflow-hidden rounded-2xl border border-border bg-card"
    >
      <header className="mb-4 flex items-center px-3 pt-3 sm:px-5 sm:pt-5">
        <h2 id="recently-viewed-title" className="text-base font-semibold text-foreground sm:text-xl">
          بازدیدهای اخیر شما
        </h2>
      </header>

      <Button
        variant="outline"
        size="icon"
        aria-label="محصولات قبلی"
        disabled={!canGoBack}
        onClick={() => move(-1)}
        className="absolute right-2 top-1/2 z-10 hidden size-11 -translate-y-1/2 rounded-full bg-card/95 shadow-sm lg:inline-flex"
      >
        <ChevronRight aria-hidden="true" className="size-4" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label="محصولات بعدی"
        disabled={!canGoForward}
        onClick={() => move(1)}
        className="absolute left-2 top-1/2 z-10 hidden size-11 -translate-y-1/2 rounded-full bg-card/95 shadow-sm lg:inline-flex"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
      </Button>

      <div
        ref={railRef}
        className="flex snap-x snap-proximity gap-2 overflow-x-auto overscroll-x-contain px-3 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:gap-4 lg:px-5 lg:pb-5"
      >
        {visible.map((product) => (
          <div
            key={`recent-${product.id}`}
            className="h-full min-w-0 shrink-0 basis-[44%] snap-start sm:basis-[31%] md:basis-[23%] lg:basis-[calc((100%_-_64px)/5)]"
          >
            <ProductCard {...product} />
          </div>
        ))}
      </div>
    </section>
  );
}
