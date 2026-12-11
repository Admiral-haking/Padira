'use client';

import { ShoppingCart } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { ProductVariantDetail } from '../data';
import ProductBuyBoxPrice from './ProductBuyBoxPrice';
import ProductBuyBoxRows from './ProductBuyBoxRows';
import ProductQuantityStepper from './ProductQuantityStepper';

/** At/below this many units left we show an urgency cue, mirroring the product card. */
const LOW_STOCK_THRESHOLD = 5;

type ProductBuyBoxProps = {
  variant?: ProductVariantDetail;
  storeName: string;
  guarantee?: string;
  isPerUnit: boolean;
  inStock: boolean;
  quantity: number;
  minimum: number;
  inputMax?: number;
  quantityConstraintLabel?: string;
  onQuantityChange: (value: number) => void;
  onAddToCart: () => void;
  onNotify: () => void;
};

function dispatchMessage(inStock: boolean): string {
  if (!inStock) return 'با موجود شدن کالا به شما خبر می‌دهیم.';
  return new Date().getHours() < 14
    ? 'سفارش در اولین نوبت کاری بعدی آماده می‌شود؛ تحویل حدود ۵ تا ۷ روز کاری.'
    : 'سفارش در اولین نوبت کاری بعدی آماده می‌شود؛ تحویل حدود ۵ تا ۷ روز کاری.';
}

/** Sticky purchase panel with the existing stock, quantity and cart behavior. */
export default function ProductBuyBox({
  variant,
  storeName,
  guarantee,
  isPerUnit,
  inStock,
  quantity,
  minimum,
  inputMax,
  quantityConstraintLabel,
  onQuantityChange,
  onAddToCart,
  onNotify,
}: ProductBuyBoxProps) {
  const lowStockLeft =
    !isPerUnit &&
    inStock &&
    inputMax !== undefined &&
    inputMax > 0 &&
    inputMax <= LOW_STOCK_THRESHOLD
      ? inputMax
      : undefined;

  return (
    <Card
      role="complementary"
      aria-label="خرید محصول"
      className="gap-0 rounded-lg border-border bg-card p-3 text-card-foreground shadow-sm md:p-4"
    >
      <div className="flex flex-col gap-2">
        <ProductBuyBoxRows
          storeName={storeName}
          guarantee={guarantee}
          dispatchMessage={dispatchMessage(inStock)}
        />

        <Separator />

        <ProductBuyBoxPrice variant={variant} isPerUnit={isPerUnit} inStock={inStock} />

        {lowStockLeft !== undefined ? (
          <div className="flex items-center gap-2 text-destructive">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-destructive" />
            <p className="text-[12.5px] font-bold">
              {`تنها ${lowStockLeft.toLocaleString('fa-IR')} عدد در انبار باقی مانده`}
            </p>
          </div>
        ) : null}

        {inStock ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <ProductQuantityStepper
                isPerUnit={isPerUnit}
                value={quantity}
                minimum={minimum}
                max={inputMax}
                disabled={!inStock}
                onChange={onQuantityChange}
              />
              <span className="text-[13px] text-muted-foreground">
                {isPerUnit ? 'مقدار موردنیاز' : 'تعداد'}
              </span>
            </div>
            {quantityConstraintLabel ? (
              <p className="text-[12.5px] text-muted-foreground">{quantityConstraintLabel}</p>
            ) : null}
          </div>
        ) : null}

        <Button
          id="product-primary-purchase-action"
          size="lg"
          variant="default"
          onClick={inStock ? onAddToCart : onNotify}
          className="min-h-[50px] w-full rounded-lg text-sm font-extrabold shadow-none"
        >
          {inStock ? <ShoppingCart aria-hidden="true" className="size-4" /> : null}
          {inStock ? 'افزودن به سبد' : 'اطلاع از موجود شدن'}
        </Button>
        {inStock ? (
          <p className="text-center text-xs text-muted-foreground">
            ۷ روز ضمانت بازگشت • پرداخت امن بانکی
          </p>
        ) : null}
      </div>
    </Card>
  );
}
