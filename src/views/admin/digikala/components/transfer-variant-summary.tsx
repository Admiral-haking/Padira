'use client';

import { Chip, Stack, Typography } from '@mui/material';
import { dgkColorName, dgkSalePriceRial, dgkSellableStock, dgkSizeName } from './variant-helpers';

function value(value: unknown): string {
  return value === undefined || value === null || String(value).trim() === ''
    ? 'نامشخص'
    : String(value);
}

export function TransferVariantSummary({
  variant,
  compact = false,
}: {
  variant: Record<string, unknown>;
  compact?: boolean;
}) {
  const color = dgkColorName(variant);
  const size = dgkSizeName(variant);
  const active = variant.active ?? variant.is_active ?? variant.variant_active;
  const isActive = active === undefined ? true : active !== false && active !== 0 && active !== '0';
  const price = Math.round(dgkSalePriceRial(variant) / 10);
  const stock = dgkSellableStock(variant);
  return (
    <Stack spacing={0.5} sx={{ minWidth: 0 }}>
      <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
        <Chip size="small" variant="outlined" label={`رنگ: ${value(color)}`} />
        <Chip size="small" variant="outlined" label={`سایز: ${value(size)}`} />
        <Chip
          size="small"
          variant="outlined"
          label={`شناسه رنگ: ${value(variant.color_id ?? variant.source_color_id)}`}
        />
        <Chip
          size="small"
          variant="outlined"
          label={`شناسه سایز: ${value(variant.size_id ?? variant.source_size_id)}`}
        />
        {!compact && (
          <>
            <Chip
              size="small"
              variant="outlined"
              label={`قیمت: ${price > 0 ? price.toLocaleString('fa-IR') : 'نامشخص'} تومان`}
            />
            <Chip
              size="small"
              variant="outlined"
              label={`موجودی: ${stock.toLocaleString('fa-IR')}`}
            />
          </>
        )}
        <Chip
          size="small"
          color={isActive ? 'success' : 'default'}
          variant="outlined"
          label={isActive ? 'فعال' : 'غیرفعال'}
        />
      </Stack>
      {!compact && (
        <Typography
          variant="caption"
          color="text.secondary"
          dir="ltr"
          sx={{ overflowWrap: 'anywhere' }}
        >
          variant: {value(variant.product_variant_id ?? variant.id)} · seller code:{' '}
          {value(variant.supplier_code ?? variant.seller_code)}
        </Typography>
      )}
    </Stack>
  );
}
