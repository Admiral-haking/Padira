'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard, { ProductCardProps } from '@/components/product';
import { Button } from '@/components/ui/button';
import { useHorizontalRail } from '@/hooks/use-horizontal-rail';
import ProductRailSeeAll from './product-rail-see-all';
import { cn } from '@/lib/utils';

type Props = {
  products: ProductCardProps[];
};

export default function DiscountClient({ products }: Props) {
  const { railRef, canGoBack, canGoForward, move } = useHorizontalRail();

  return (
    <div className="relative px-6 pb-6">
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
        className="flex snap-x snap-proximity items-stretch gap-2 overflow-x-auto overscroll-x-contain scroll-px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:gap-4 md:scroll-px-5"
      >
        {products.map((item, index) => (
          <div
            key={item.id}
            className="h-full min-w-0 shrink-0 basis-[calc((100%_-_9.6px)/2.2)] snap-start sm:basis-[calc((100%_-_17.6px)/3.2)] md:basis-[calc((100%_-_25.6px)/4.2)] lg:basis-[calc((100%_-_64px)/5)]"
          >
            <ProductCard {...item} priorityImage={index === 0} />
          </div>
        ))}
        <div className="h-full min-w-0 shrink-0 basis-[calc((100%_-_9.6px)/2.2)] snap-start sm:basis-[calc((100%_-_17.6px)/3.2)] md:basis-[calc((100%_-_25.6px)/4.2)] lg:basis-[calc((100%_-_64px)/5)]">
          <ProductRailSeeAll href="/store?sort=discount" />
        </div>
      </div>
    </div>
  );
}

const railButtonClass = (side: 'left' | 'right') =>
  cn(
    'absolute top-[38%] z-10 hidden size-8 -translate-y-1/2 rounded-full border-border bg-card/95 shadow-none lg:inline-flex',
    side === 'left' ? 'left-2' : 'right-2',
  );
