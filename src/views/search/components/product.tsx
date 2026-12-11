import Image from 'next/image';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import CurrencyMark from '@/components/product/currency-mark';
import type { ProductSearchItem } from '../loaders';

function formatPrice(price: number): string {
  return new Intl.NumberFormat('fa-IR').format(price);
}

export default function ProductSearchLink({
  title,
  slug,
  minPrice,
  maxPrice,
  images,
  inventoryTotal,
  activeInStockVariantCount,
}: ProductSearchItem) {
  const firstImage = images[0];
  const hasInventoryFacts =
    Number.isFinite(activeInStockVariantCount) && Number.isFinite(inventoryTotal);
  const inStock = hasInventoryFacts && ((activeInStockVariantCount ?? 0) > 0 || inventoryTotal > 0);

  const priceDisplay = (() => {
    if (minPrice === undefined || maxPrice === undefined) return null;
    if (minPrice === maxPrice) return formatPrice(maxPrice);
    return `${formatPrice(minPrice)} ~ ${formatPrice(maxPrice)}`;
  })();

  return (
    <Link href={`/product/${slug}`} className="block rounded-xl no-underline">
      <Card className="p-3 transition-colors hover:border-primary/30 hover:bg-primary/[0.02]">
        <div className="flex items-center gap-3">
          {firstImage ? (
            <div className="size-[72px] shrink-0 overflow-hidden rounded-lg bg-muted p-1">
              <Image
                src={firstImage}
                width={72}
                height={72}
                alt={title}
                loading="lazy"
                className="size-full object-contain"
              />
            </div>
          ) : (
            <div aria-hidden="true" className="size-[72px] shrink-0 rounded-lg bg-muted" />
          )}

          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-sm leading-6 text-foreground">{title}</div>
            {priceDisplay ? (
              <div className="mt-1 flex flex-wrap items-center gap-1 text-primary">
                <span className="text-sm font-black tabular-nums">{priceDisplay}</span>
                <CurrencyMark size={18} />
              </div>
            ) : null}
            <div className="mt-2">
              <Badge
                variant="outline"
                aria-label={
                  !hasInventoryFacts ? 'وضعیت موجودی نامشخص' : inStock ? 'موجود' : 'ناموجود'
                }
                className={
                  !hasInventoryFacts || !inStock
                    ? 'border-border bg-muted text-muted-foreground'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800'
                }
              >
                {!hasInventoryFacts ? 'وضعیت نامشخص' : inStock ? 'موجود' : 'ناموجود'}
              </Badge>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

export function ProductSearchLinkPlaceholder() {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-3">
        <Skeleton className="size-[72px] shrink-0 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-6 w-[60px] rounded-full" />
        </div>
      </div>
    </Card>
  );
}
