'use client';

import { TrendingDown } from 'lucide-react';
import { useMemo } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import type { ProductPriceHistory as PriceHistory } from '@/services/catalog/priceHistoryService';
import { formatPrice } from './view-client-helpers';

type ProductPriceHistoryProps = {
  history?: PriceHistory;
  currentPrice?: number;
};

const WIDTH = 320;
const HEIGHT = 72;
const PAD = 6;

/** Compact inline trend of the recorded effective price. */
export default function ProductPriceHistory({ history, currentPrice }: ProductPriceHistoryProps) {
  const points = history?.points ?? [];

  const path = useMemo(() => {
    if (points.length < 2) return '';
    const prices = points.map((point) => point.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const span = max - min || 1;
    const step = (WIDTH - PAD * 2) / (points.length - 1);
    return points
      .map((point, index) => {
        const x = PAD + index * step;
        const y = HEIGHT - PAD - ((point.price - min) / span) * (HEIGHT - PAD * 2);
        return (index === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
      })
      .join(' ');
  }, [points]);

  if (!history || points.length < 2) return null;

  const atLowest =
    typeof currentPrice === 'number' && currentPrice > 0 && currentPrice <= history.lowestInWindow;

  return (
    <Accordion type="single" collapsible className="rounded-xl border border-border bg-card">
      <AccordionItem value="product-price-history" className="border-0">
        <AccordionTrigger className="min-h-14 px-3 py-3 text-start hover:no-underline">
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-extrabold">
              روند قیمت ({history.windowDays.toLocaleString('fa-IR')} روز اخیر)
            </span>
            {atLowest ? (
              <Badge variant="secondary" className="inline-flex items-center gap-1 font-bold">
                <TrendingDown aria-hidden="true" className="size-4 text-success" />
                کمترین قیمت اخیر
              </Badge>
            ) : null}
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-3 pb-3">
          <svg
            viewBox={'0 0 ' + WIDTH + ' ' + HEIGHT}
            role="img"
            aria-label="نمودار تغییرات قیمت"
            className="block h-auto w-full"
          >
            <path
              d={path}
              fill="none"
              className="stroke-primary"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <p>
              کمترین:{' '}
              <strong className="text-foreground">{formatPrice(history.lowestInWindow)}</strong>
            </p>
            <p>
              بیشترین:{' '}
              <strong className="text-foreground">{formatPrice(history.highestPrice)}</strong>
            </p>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
