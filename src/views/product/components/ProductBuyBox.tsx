'use client';

import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';

import type { ProductVariantDetail } from '../data';
import { pdpCardSx } from '../pdp-tokens';
import ProductBuyBoxPrice from './ProductBuyBoxPrice';
import ProductBuyBoxRows from './ProductBuyBoxRows';
import ProductQuantityStepper from './ProductQuantityStepper';

/** At/below this many units left we show an urgency cue, mirroring the product card. */
const LOW_STOCK_THRESHOLD = 5;

type ProductBuyBoxProps = {
  variant?: ProductVariantDetail;
  storeName: string;
  guarantee?: string;
  /** Server-computed nationwide delivery range, e.g. "۲ تا ۵ روز کاری". */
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

/**
 * The sticky purchase column — Digikala's most distinctive PDP element.
 *
 * Pulling price, stock, quantity and the CTA out of the long details card and
 * pinning them in their own column is the point of the redesign: on the old
 * two-column layout the buy button scrolled away behind the spec accordion.
 *
 * Hidden on mobile at the call site — `MobilePurchaseBar` covers that case.
 */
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
  // Urgency cue: few units left (fixed-price only — `inputMax` there is the unit
  // stock cap). A real scarcity signal lifts conversion without fake countdowns.
  const lowStockLeft =
    !isPerUnit &&
    inStock &&
    inputMax !== undefined &&
    inputMax > 0 &&
    inputMax <= LOW_STOCK_THRESHOLD
      ? inputMax
      : undefined;

  return (
    <Box
      component="aside"
      aria-label="خرید محصول"
      sx={{
        ...pdpCardSx,
        bgcolor: { xs: 'background.paper', md: 'grey.50' },
        borderColor: 'divider',
        borderRadius: 1.5,
        p: { xs: 1.25, md: 1.5 },
      }}
    >
      <Stack spacing={1}>
        <ProductBuyBoxRows
          storeName={storeName}
          guarantee={guarantee}
          dispatchMessage={dispatchMessage(inStock)}
        />

        <Divider />

        <ProductBuyBoxPrice variant={variant} isPerUnit={isPerUnit} inStock={inStock} />

        {lowStockLeft !== undefined ? (
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ color: 'error.main' }}>
            <Box
              aria-hidden
              component="span"
              sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'error.main' }}
            />
            <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
              {`تنها ${lowStockLeft.toLocaleString('fa-IR')} عدد در انبار باقی مانده`}
            </Typography>
          </Stack>
        ) : null}

        {inStock ? (
          <Stack spacing={0.75}>
            <Stack direction="row" alignItems="center" gap={1}>
              <ProductQuantityStepper
                isPerUnit={isPerUnit}
                value={quantity}
                minimum={minimum}
                max={inputMax}
                disabled={!inStock}
                onChange={onQuantityChange}
              />
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                {isPerUnit ? 'مقدار موردنیاز' : 'تعداد'}
              </Typography>
            </Stack>
            {quantityConstraintLabel ? (
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                {quantityConstraintLabel}
              </Typography>
            ) : null}
          </Stack>
        ) : null}

        <Button
          id="product-primary-purchase-action"
          fullWidth
          size="large"
          variant="contained"
          color="secondary"
          onClick={inStock ? onAddToCart : onNotify}
          startIcon={inStock ? <ShoppingCartOutlinedIcon /> : undefined}
          sx={{
            minHeight: 50,
            borderRadius: 1,
            fontWeight: 800,
            fontSize: 14,
            boxShadow: 'none',
          }}
        >
          {inStock ? 'افزودن به سبد' : 'اطلاع از موجود شدن'}
        </Button>
        {inStock ? (
          <Typography sx={{ fontSize: 12, color: 'text.secondary', textAlign: 'center' }}>
            ۷ روز ضمانت بازگشت • پرداخت امن بانکی
          </Typography>
        ) : null}
      </Stack>
    </Box>
  );
}
