import { Box, Stack, Typography } from '@mui/material';

import CurrencyMark from '@/components/product/currency-mark';
import type { ProductVariantDetail } from '../data';
import { FORMATTER } from './view-client-helpers';

type ProductBuyBoxPriceProps = {
  variant?: ProductVariantDetail;
  isPerUnit: boolean;
  inStock: boolean;
};

/**
 * Digikala's price block: a discount pill and the struck original on one line,
 * the final price large underneath.
 *
 * The pill is `#c62828` rather than the theme's `error.main` (#DC2626) because
 * white-on-#DC2626 lands at ~4.0:1 — under the AA floor for this size. Same
 * override the product card and `ProductInfoRows` already make.
 */
export default function ProductBuyBoxPrice({
  variant,
  isPerUnit,
  inStock,
}: ProductBuyBoxPriceProps) {
  if (!variant) return null;
  if (!Number.isFinite(variant.finalPrice) || variant.finalPrice <= 0) {
    return (
      <Typography sx={{ fontSize: 13, color: 'warning.main', fontWeight: 700 }}>
        قیمت در حال بررسی است
      </Typography>
    );
  }

  const hasDiscount = Boolean(
    variant.offerAmount &&
    variant.discountPercent &&
    variant.discountPercent > 0 &&
    variant.discountPercent < 100,
  );
  const savingAmount = hasDiscount ? Math.max(0, variant.unitPrice - variant.finalPrice) : 0;

  return (
    <Stack spacing={0.4} sx={{ opacity: inStock ? 1 : 0.6 }}>
      {hasDiscount ? (
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
          <Box
            sx={{
              px: 0.75,
              py: '1px',
              borderRadius: '12px',
              bgcolor: '#101010',
              color: '#fff',
              fontSize: { xs: 10, md: 12 },
              fontWeight: 600,
              lineHeight: 1.7,
              flexShrink: 0,
            }}
          >
            ٪{variant.discountPercent?.toLocaleString('fa-IR')}
          </Box>
          <Typography variant="priceStrike" color="text.secondary" sx={{ fontSize: 13 }}>
            {FORMATTER.format(Math.max(0, Math.floor(variant.unitPrice)))}
          </Typography>
        </Stack>
      ) : null}

      <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={0.6}>
        <Typography variant="priceLarge" sx={{ fontSize: { xs: 21, md: 23 } }}>
          {FORMATTER.format(Math.max(0, Math.floor(variant.finalPrice)))}
        </Typography>
        <CurrencyMark size={19} />
      </Stack>

      {isPerUnit && variant.unitOfMeasure ? (
        <Typography sx={{ fontSize: 12, color: 'text.secondary', textAlign: 'end' }}>
          به‌ازای هر {variant.unitOfMeasure}
        </Typography>
      ) : null}

      {variant.offerLabel ? (
        <Typography sx={{ fontSize: 12, color: 'error.main', textAlign: 'end', fontWeight: 600 }}>
          {variant.offerLabel}
        </Typography>
      ) : null}

      {savingAmount > 0 ? (
        <Typography sx={{ fontSize: 12, color: 'success.main', textAlign: 'end', fontWeight: 700 }}>
          {FORMATTER.format(Math.floor(savingAmount))} تومان سود شما از این خرید
        </Typography>
      ) : null}
    </Stack>
  );
}
