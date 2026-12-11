'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useHorizontalRail } from '@/hooks/use-horizontal-rail';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import ProductCard, { type ProductCardProps } from '@/components/product';
import ProductRailSeeAll from './product-rail-see-all';

export type ProductTab = {
  id: string;
  label: string;
  /** Every category id in this tab's subtree; a product matches if it has any. */
  matchIds: string[];
};

/** Below this a tab is not worth showing — a tab that reveals one card is noise. */
const MIN_PRODUCTS_PER_TAB = 2;

const ALL_TAB_ID = '__all__';

export default function TabbedProductSectionClient({
  products,
  tabs,
  href,
}: {
  products: ProductCardProps[];
  tabs: ProductTab[];
  href: string;
}) {
  const [active, setActive] = useState(ALL_TAB_ID);
  const { railRef, canGoBack, canGoForward, move, update } = useHorizontalRail();

  // Only keep tabs that actually have enough products in this section's set.
  // The category tree is site-wide, but a section holds ~12 products, so most
  // roots would otherwise render an empty tab.
  const visibleTabs = useMemo(() => {
    const withCounts = tabs.map((tab) => {
      const ids = new Set(tab.matchIds);
      const count = products.filter((product) =>
        (product.categoryIds ?? []).some((id) => ids.has(id)),
      ).length;
      return { tab, count };
    });
    return withCounts
      .filter((entry) => entry.count >= MIN_PRODUCTS_PER_TAB)
      .map((entry) => entry.tab);
  }, [products, tabs]);

  const shown = useMemo(() => {
    if (active === ALL_TAB_ID) return products;
    const tab = visibleTabs.find((item) => item.id === active);
    if (!tab) return products;
    const ids = new Set(tab.matchIds);
    return products.filter((product) => (product.categoryIds ?? []).some((id) => ids.has(id)));
  }, [active, products, visibleTabs]);

  return (
    <div className="relative px-3 pb-3 md:px-4 md:pb-4">
      {visibleTabs.length > 0 ? (
        <Tabs
          value={active}
          onValueChange={(next) => {
            setActive(next);
            requestAnimationFrame(update);
          }}
          className="mb-3"
        >
          <TabsList className="h-auto w-full justify-start gap-2 overflow-x-auto bg-transparent p-0">
            {[{ id: ALL_TAB_ID, label: 'همه', matchIds: [] }, ...visibleTabs].map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="min-h-11 shrink-0 rounded-full bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted data-[state=active]:bg-primary data-[state=active]:text-primary-foreground md:text-sm"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}

      <Button
        variant="outline"
        size="icon"
        aria-label="محصولات قبلی"
        disabled={!canGoBack}
        onClick={() => move(-1)}
        className={railButtonClass('right')}
      >
        <ChevronRight aria-hidden="true" className="size-4" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label="محصولات بعدی"
        disabled={!canGoForward}
        onClick={() => move(1)}
        className={railButtonClass('left')}
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
      </Button>

      <div
        ref={railRef}
        className="flex snap-x snap-proximity items-stretch gap-2 overflow-x-auto overscroll-x-contain scroll-px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden motion-reduce:snap-none motion-reduce:scroll-auto lg:gap-4 md:scroll-px-5"
      >
        {/* Every card the same size — deliberately no per-index `layoutVariant`.
              Switching some cards to `compact` misaligns the price and CTA across
              a row, which is the one thing a comparison grid has to hold. */}
        {shown.map((item, index) => (
          <div
            key={item.id}
            className="h-full min-w-0 shrink-0 basis-[calc((100%_-_9.6px)/2.2)] snap-start sm:basis-[calc((100%_-_17.6px)/3.2)] md:basis-[calc((100%_-_25.6px)/4.2)] lg:basis-[calc((100%_-_64px)/5)]"
          >
            <ProductCard {...item} priorityImage={index < 2} />
          </div>
        ))}
        <div className="h-full min-w-0 shrink-0 basis-[calc((100%_-_9.6px)/2.2)] snap-start sm:basis-[calc((100%_-_17.6px)/3.2)] md:basis-[calc((100%_-_25.6px)/4.2)] lg:basis-[calc((100%_-_64px)/5)]">
          <ProductRailSeeAll href={href} />
        </div>
      </div>
    </div>
  );
}

const railButtonClass = (side: 'left' | 'right') =>
  cn(
    'absolute top-[48%] z-10 hidden size-8 -translate-y-1/2 rounded-full border-border bg-card/95 shadow-none lg:inline-flex',
    side === 'left' ? 'left-2' : 'right-2',
  );
