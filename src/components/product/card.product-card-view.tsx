'use client';

import { Clock3, GitCompareArrows, Star } from 'lucide-react';
import Link from 'next/link';

import OptimizedImage from '../image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { useProductCardController } from './card.product-card-controller';
import { FALLBACK_IMAGE, faNumber, formatPrice, resolveColorSwatch } from './card.shared';
import CurrencyMark from './currency-mark';
import { ProductAvailabilityBadge } from './product-availability-badge';

type Model = ReturnType<typeof useProductCardController>;

export function renderProductCard(model: Model) {
  const {
    title,
    brand,
    finalPrice,
    originalPrice,
    discountPercent,
    inStock,
    stockCount,
    imageUrl,
    priorityImage,
    hasDiscount,
    lowStock,
    href,
    rating,
    reviewCount,
    displayColors,
    sizeCount,
    isCompared,
    toggleCompare,
  } = model;

  return (
    <Card
      suppressHydrationWarning
      className={`group relative flex h-full min-w-0 max-w-full flex-col overflow-hidden rounded-xl border border-border bg-card p-0 text-card-foreground shadow-none transition-[border-color,box-shadow] duration-200 hover:border-accent/50 hover:shadow-[0_8px_24px_rgba(44,26,22,0.07)] ${!inStock ? 'grayscale-[.6]' : ''}`}
    >
      <Link
        href={href}
        aria-label={inStock ? 'مشاهده و خرید' : 'ناموجود'}
        className="block min-w-0 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div className="relative aspect-square w-full overflow-hidden border-b border-border bg-muted/70 p-2 md:p-3">
          <OptimizedImage
            alt={title}
            src={imageUrl ?? FALLBACK_IMAGE}
            fallbackSrc={FALLBACK_IMAGE}
            fill
            priority={priorityImage}
            fetchPriority={priorityImage ? 'high' : 'auto'}
            loading={priorityImage ? undefined : 'lazy'}
            sizes="(max-width: 600px) 46vw, (max-width: 900px) 33vw, 25vw"
            style={{ objectFit: 'contain', transition: 'transform 300ms ease' }}
            containerStyle={{ backgroundColor: 'transparent' }}
          />

          {hasDiscount && typeof discountPercent === 'number' && discountPercent > 0 ? (
            <Badge
              variant="destructive"
              className="absolute start-2 top-2 min-w-10 rounded-md border-0 px-2 py-1 text-xs font-extrabold leading-none md:min-w-11"
            >
              {faNumber(discountPercent)}٪
            </Badge>
          ) : null}

          {!inStock ? (
            <div className="absolute inset-0 grid place-items-center bg-foreground/30 backdrop-blur-[1.5px]">
              <span className="rounded-full border border-border bg-card px-3 py-1 text-sm font-bold text-foreground">
                ناموجود
              </span>
            </div>
          ) : null}

          {lowStock ? (
            <div className="absolute bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-md bg-destructive px-2 py-1 text-[10px] font-bold leading-tight text-destructive-foreground md:text-[11px]">
              <Clock3 aria-hidden="true" className="size-3.5" />
              باقی مانده {faNumber(stockCount as number)} عدد
            </div>
          ) : null}
        </div>
      </Link>

      <CardContent className="flex min-w-0 flex-1 flex-col gap-2 overflow-hidden px-2 py-2 sm:px-2.5 sm:py-2.5 md:px-3 md:py-3">
        <span className="h-3.5 overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-medium leading-[14px] text-muted-foreground">
          {brand ?? ''}
        </span>

        <Link
          href={href}
          title={title}
          className="line-clamp-2 min-h-[3.1em] w-full break-words text-[13px] leading-[1.55] text-foreground no-underline transition-colors hover:text-accent focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
        >
          {title}
        </Link>

        <div className="flex h-5 min-w-0 items-center justify-between gap-2 overflow-hidden text-muted-foreground">
          <div className="flex min-w-[34px] items-center gap-1">
            {rating > 0 ? (
              <>
                <Star aria-hidden="true" className="size-3.5 fill-warning text-warning" />
                <span className="text-[11px] leading-none">
                  {rating.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}
                  {reviewCount ? ` (${faNumber(reviewCount)})` : ''}
                </span>
              </>
            ) : null}
          </div>

          <div className="flex min-w-0 items-center gap-1">
            {displayColors.map((color, index) => (
              <span
                key={`${color}-${index}`}
                aria-label={`رنگ ${index + 1}`}
                className="size-[11px] shrink-0 rounded-full border border-border"
                style={{ backgroundColor: resolveColorSwatch(color) }}
              />
            ))}
            {sizeCount > 0 ? (
              <span className="ms-0.5 whitespace-nowrap text-[11px]">
                {faNumber(sizeCount)} سایز
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-auto flex min-w-0 flex-col gap-1.5">
          <div className="flex w-full min-w-0 flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-2">
            <div className="flex w-full min-w-0 justify-start sm:w-auto">
              <ProductAvailabilityBadge inStock={inStock} lowStock={lowStock} stockCount={stockCount} />
            </div>

            <div className="flex min-w-0 max-w-full flex-col items-end sm:flex-1">
              <div className="flex min-h-4 min-w-0 max-w-full flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5 sm:flex-nowrap">
                {hasDiscount ? (
                  <>
                    <span className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-medium text-muted-foreground line-through md:text-xs">
                      {formatPrice(originalPrice as number)}
                    </span>
                    {typeof discountPercent === 'number' && discountPercent > 0 ? (
                      <Badge className="shrink-0 rounded px-1 py-[0.15rem] text-[9px] font-extrabold leading-relaxed md:text-[10px]">
                        {faNumber(discountPercent)}٪ تخفیف
                      </Badge>
                    ) : null}
                  </>
                ) : null}
              </div>

              <div className="flex min-w-0 max-w-full items-baseline justify-end gap-1">
                <span className="min-w-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-sm font-extrabold leading-[1.3] tabular-nums text-foreground sm:text-base md:text-lg">
                  {formatPrice(finalPrice)}
                </span>
                <CurrencyMark size={19} />
              </div>
            </div>
          </div>

          <div className="mt-1 flex min-w-0 items-center gap-2">
            {inStock ? (
              <Button
                asChild
                className="h-10 min-w-0 flex-1 rounded-lg bg-accent px-2 text-[13px] font-bold text-accent-foreground hover:bg-accent/90"
              >
                <Link href={href} aria-label="مشاهده و انتخاب محصول">
                  <span className="hidden min-[600px]:inline">مشاهده و خرید</span>
                  <span className="min-[600px]:hidden">خرید</span>
                </Link>
              </Button>
            ) : (
              <Button
                disabled
                className="h-10 min-w-0 flex-1 rounded-lg bg-muted px-2 text-[13px] font-bold text-muted-foreground"
              >
                ناموجود
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleCompare}
              aria-pressed={isCompared}
              aria-label={isCompared ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
              title={isCompared ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
              className={`size-10 shrink-0 rounded-lg ${isCompared ? 'border-accent bg-accent/10 text-accent hover:bg-accent/15' : 'border-border bg-card text-muted-foreground hover:border-foreground hover:text-foreground'}`}
            >
              <GitCompareArrows aria-hidden="true" className="size-[17px]" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
