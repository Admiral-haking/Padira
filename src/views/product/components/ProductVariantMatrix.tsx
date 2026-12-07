'use client';

import { Box, Chip, Stack, Typography } from '@mui/material';
import ContextHelpButton from '@/components/help/context-help-button';
import CurrencyMark from '@/components/product/currency-mark';
import type { ProductVariantDetail, VariantAttributeDefinition } from '../data';
import { FORMATTER } from './view-client-helpers';

type ProductVariantMatrixProps = {
  variants: ProductVariantDetail[];
  variantAttributes: VariantAttributeDefinition[];
};

/**
 * Side-by-side comparison table of a product's own variants (backlog item 14).
 * Columns are the variant-defining attributes plus price and stock so a buyer
 * can compare تنوع‌ها بدون کلیک روی هرکدام. Rendered only when there are at
 * least two variants and at least one distinguishing attribute.
 */
export default function ProductVariantMatrix({
  variants,
  variantAttributes,
}: ProductVariantMatrixProps) {
  if (variants.length < 2 || variantAttributes.length === 0) {
    return null;
  }

  return (
    <Box
      component="section"
      aria-labelledby="variant-matrix-title"
      sx={{
        mt: { xs: 3, md: 4 },
        borderRadius: { xs: 2, md: 3 },
        border: '1px solid',
        borderColor: 'divider',
        p: { xs: 2, md: 3 },
        bgcolor: 'background.paper',
      }}
    >
      <Stack direction="row" alignItems="center" gap={0.5} mb={1.5}>
        <Typography id="variant-matrix-title" component="h2" variant="h6" fontWeight={700}>
          مقایسه تنوع‌های این کالا
        </Typography>
        <ContextHelpButton label="مقایسه تنوع‌های کالا" />
      </Stack>

      <Box sx={{ overflowX: 'auto' }}>
        <Box
          component="table"
          sx={{
            width: '100%',
            minWidth: 480,
            borderCollapse: 'collapse',
            '& th, & td': {
              textAlign: 'right',
              p: 1.25,
              borderBottom: '1px solid',
              borderColor: 'divider',
              whiteSpace: 'nowrap',
            },
            '& thead th': {
              fontSize: '0.8rem',
              color: 'text.secondary',
              fontWeight: 700,
              bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.04)',
            },
          }}
        >
          <thead>
            <tr>
              {variantAttributes.map((attr) => (
                <th key={attr.key}>{attr.label}</th>
              ))}
              <th>قیمت</th>
              <th>موجودی</th>
            </tr>
          </thead>
          <tbody>
            {variants.map((variant) => {
              const inStock = variant.inventoryQuantity > 0;
              return (
                <tr key={variant.id}>
                  {variantAttributes.map((attr) => (
                    <td key={attr.key}>
                      <Typography variant="body2" fontWeight={600}>
                        {variant.variantAttributeValues[attr.key] ?? '—'}
                      </Typography>
                    </td>
                  ))}
                  <td>
                    <Stack spacing={0.25}>
                      <Stack direction="row" alignItems="center" gap={0.4}>
                        <Typography variant="body2" fontWeight={700}>
                          {FORMATTER.format(Math.max(0, Math.floor(variant.finalPrice ?? 0)))}
                        </Typography>
                        <CurrencyMark size={17} />
                      </Stack>
                      {variant.discountPercent ? (
                        <Typography variant="caption" color="error.main">
                          {variant.discountPercent.toLocaleString('fa-IR')}٪ تخفیف
                        </Typography>
                      ) : null}
                    </Stack>
                  </td>
                  <td>
                    <Chip
                      size="small"
                      variant="outlined"
                      color={inStock ? 'success' : 'default'}
                      label={inStock ? 'موجود' : 'ناموجود'}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Box>
      </Box>
    </Box>
  );
}
