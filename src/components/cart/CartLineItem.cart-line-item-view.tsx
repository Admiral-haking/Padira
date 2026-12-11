'use client';

import Image from 'next/image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FALLBACK_IMAGE, formatToman } from './CartLineItem';
import type { useCartLineItemController } from './CartLineItem.cart-line-item-controller';
import { CartStockNotice } from './CartStockNotice';

type Model = ReturnType<typeof useCartLineItemController>;

export function renderCartLineItem(model: Model) {
  const {
    line,
    mode,
    removeLine,
    saveForLater,
    moveSavedToCart,
    removeSavedLine,
    subtotal,
    baseSubtotal,
    min,
    max,
    quantityConstraintLabel,
    handleIncrease,
    handleDecrease,
    handleManualChange,
    qtyDisplay,
    qtyStep,
    unitLabel,
    stockNotice,
  } = model;
  const canDecrease =
    line.priceModel === 'per_unit'
      ? qtyDisplay > (min ?? 0)
      : qtyDisplay > Math.max(1, Math.ceil(min ?? 1));
  const canIncrease = max === undefined || qtyDisplay < max;
  const attributesSummary = (line.attributesSummary ?? '').replace(/\| weightGrams: [0-9]+/g, '');

  return (
    <article
      dir="rtl"
      className="flex gap-3 rounded-2xl border border-border bg-card p-2.5 sm:gap-4 sm:p-3"
    >
      <Image
        src={line.mediaThumbId ? `/api/media/${line.mediaThumbId}` : FALLBACK_IMAGE}
        alt={line.title}
        width={80}
        height={80}
        unoptimized
        className="h-[72px] w-[72px] shrink-0 rounded-xl border border-border bg-muted object-contain sm:h-20 sm:w-20"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-w-0 items-start justify-between gap-2 sm:gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="line-clamp-2 text-sm font-bold leading-6 text-foreground sm:line-clamp-3">
              {line.title}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {attributesSummary.trim() ? (
                <span className="line-clamp-2 max-w-full break-words rounded-md bg-muted px-2 py-1 text-xs leading-5 text-muted-foreground">
                  {attributesSummary}
                </span>
              ) : null}
              {line.priceModel === 'per_unit' ? (
                <Badge variant="outline" className="h-6 rounded-lg font-bold">
                  فروش وزنی
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-0.5 pt-0.5">
            {line.variantOfferAmount ? (
              <span className="text-xs text-muted-foreground line-through">
                {formatToman(baseSubtotal)}
              </span>
            ) : null}
            <span className="whitespace-nowrap text-sm font-black text-foreground">
              {formatToman(subtotal)}
            </span>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-col gap-1">
            <div className="flex w-fit items-center overflow-hidden rounded-xl border border-border bg-background">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="کاهش تعداد"
                onClick={handleDecrease}
                disabled={!canDecrease}
                className="h-10 w-10 rounded-none sm:h-9 sm:w-9"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width={18}
                  height={18}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path fill="currentColor" d="M19 12.998H5v-2h14z" />
                </svg>
              </Button>
              <Input
                value={qtyDisplay}
                type="number"
                min={
                  line.priceModel === 'per_unit'
                    ? (min ?? undefined)
                    : Math.max(1, Math.ceil(min ?? 1))
                }
                max={
                  max === undefined
                    ? undefined
                    : line.priceModel === 'per_unit'
                      ? max
                      : Math.floor(max)
                }
                step={qtyStep}
                inputMode="decimal"
                dir="ltr"
                aria-label="تعداد کالا"
                onChange={(event) => handleManualChange(event.target.value)}
                className="h-10 w-14 rounded-none border-x-0 border-y-0 border-input bg-transparent p-0 text-center shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none sm:h-9"
              />
              {unitLabel ? (
                <span className="px-1 text-xs text-muted-foreground">{unitLabel}</span>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="افزایش تعداد"
                onClick={handleIncrease}
                disabled={!canIncrease}
                className="h-10 w-10 rounded-none sm:h-9 sm:w-9"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width={18}
                  height={18}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M18 12.998h-5v5a1 1 0 0 1-2 0v-5H6a1 1 0 0 1 0-2h5v-5a1 1 0 0 1 2 0v5h5a1 1 0 0 1 0 2"
                  />
                </svg>
              </Button>
            </div>
            {quantityConstraintLabel ? (
              <span className="hidden text-xs leading-5 text-muted-foreground sm:block">
                {quantityConstraintLabel}
              </span>
            ) : null}
            {stockNotice ? (
              <CartStockNotice severity={stockNotice.severity} text={stockNotice.text} />
            ) : null}
          </div>

          <div className="-ml-1 flex flex-wrap items-center gap-1 sm:ml-0">
            {mode === 'cart' ? (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => saveForLater(line.variantId)}
                className="h-auto px-1 py-1 text-xs font-bold"
              >
                ذخیره برای بعد
              </Button>
            ) : (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => moveSavedToCart(line.variantId)}
                className="h-auto px-1 py-1 text-xs font-bold"
              >
                بازگردانی به سبد
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="حذف کالا از سبد"
              onClick={() =>
                mode === 'cart' ? removeLine(line.variantId) : removeSavedLine(line.variantId)
              }
              className="h-10 w-10 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width={20}
                height={20}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12z"
                />
              </svg>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
