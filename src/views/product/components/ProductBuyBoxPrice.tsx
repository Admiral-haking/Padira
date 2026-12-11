import { Badge } from '@/components/ui/badge';
import CurrencyMark from '@/components/product/currency-mark';
import type { ProductVariantDetail } from '../data';
import { FORMATTER } from './view-client-helpers';

type ProductBuyBoxPriceProps = {
  variant?: ProductVariantDetail;
  isPerUnit: boolean;
  inStock: boolean;
};

/** Product price, discount and per-unit details. */
export default function ProductBuyBoxPrice({
  variant,
  isPerUnit,
  inStock,
}: ProductBuyBoxPriceProps) {
  if (!variant) return null;
  if (!Number.isFinite(variant.finalPrice) || variant.finalPrice <= 0) {
    return <p className="text-[13px] font-bold text-warning">قیمت در حال بررسی است</p>;
  }

  const hasDiscount = Boolean(
    variant.offerAmount &&
    variant.discountPercent &&
    variant.discountPercent > 0 &&
    variant.discountPercent < 100,
  );
  const savingAmount = hasDiscount ? Math.max(0, variant.unitPrice - variant.finalPrice) : 0;

  return (
    <div className={`flex flex-col gap-1 ${inStock ? '' : 'opacity-60'}`}>
      {hasDiscount ? (
        <div className="flex items-center justify-between gap-2">
          <Badge className="shrink-0 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-semibold text-background md:text-xs">
            ٪{variant.discountPercent?.toLocaleString('fa-IR')}
          </Badge>
          <span className="text-[13px] text-muted-foreground line-through">
            {FORMATTER.format(Math.max(0, Math.floor(variant.unitPrice)))}
          </span>
        </div>
      ) : null}

      <div className="flex items-center justify-end gap-1.5">
        <strong className="text-[21px] font-extrabold tabular-nums text-foreground md:text-[23px]">
          {FORMATTER.format(Math.max(0, Math.floor(variant.finalPrice)))}
        </strong>
        <CurrencyMark size={19} />
      </div>

      {isPerUnit && variant.unitOfMeasure ? (
        <p className="text-end text-xs text-muted-foreground">به‌ازای هر {variant.unitOfMeasure}</p>
      ) : null}

      {variant.offerLabel ? (
        <p className="text-end text-xs font-semibold text-destructive">{variant.offerLabel}</p>
      ) : null}

      {savingAmount > 0 ? (
        <p className="text-end text-xs font-bold text-success">
          {FORMATTER.format(Math.floor(savingAmount))} تومان سود شما از این خرید
        </p>
      ) : null}
    </div>
  );
}
