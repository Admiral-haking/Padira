'use client';

import { Box, Chip, Stack, Typography } from '@mui/material';
import Link from 'next/link';

import {
  MARK,
  dashboardCardPadding,
  dashboardCardSx,
  faNumber,
  faToman,
  readoutSx,
} from '../dashboard-tokens';

type TopProduct = {
  productId?: string | null;
  title: string;
  revenue: number;
  quantity?: number;
};

/**
 * Best-selling products as a ranked bar list.
 *
 * The old version gave each row its own accent — first row primary, second
 * secondary, third info — tinting the border, the background and the avatar.
 * That colours *rank*, not the product: re-sort the list and every row changes
 * colour while the data stands still. It also spent five hues on a comparison
 * that has exactly one measure.
 *
 * Revenue across products is magnitude, so it gets one hue and a shared scale:
 * bars are drawn against the top seller, which is what makes "twice as much"
 * visible at a glance rather than something to compute from two chips.
 */
export default function TopProductsPanel({
  products,
  isFetching,
}: {
  products: TopProduct[];
  isFetching: boolean;
}) {
  const max = products.reduce((peak, item) => Math.max(peak, item.revenue), 0) || 1;

  return (
    <Stack sx={{ ...dashboardCardSx, p: dashboardCardPadding, height: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h2" sx={{ fontSize: 14.5, fontWeight: 800 }}>
            پرفروش‌ترین محصولات
          </Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}>
            درآمد و تعداد فروش
          </Typography>
        </Box>
        <Chip
          label="۳۰ روز اخیر"
          size="small"
          variant="outlined"
          sx={{ borderRadius: 1, fontSize: 11.5, borderColor: 'divider', flexShrink: 0 }}
        />
      </Stack>

      <Stack spacing={1.75} sx={{ mt: 2.5, flex: 1 }}>
        {products.length === 0 ? (
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            {isFetching ? 'در حال بارگذاری…' : 'فروشی در این بازه ثبت نشده است.'}
          </Typography>
        ) : (
          products.map((product, index) => (
            <Stack key={product.productId ?? product.title} spacing={0.75}>
              <Stack direction="row" alignItems="baseline" gap={1}>
                <Typography sx={{ ...readoutSx, fontSize: 12, color: 'text.disabled', width: 16 }}>
                  {faNumber(index + 1)}
                </Typography>
                <Typography
                  component={product.productId ? Link : 'span'}
                  href={
                    product.productId ? `/admin/catalog/products/${product.productId}` : undefined
                  }
                  sx={{
                    fontSize: 13,
                    fontWeight: 600,
                    flex: 1,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    color: 'text.primary',
                    textDecoration: 'none',
                    '&:hover': product.productId ? { color: 'secondary.main' } : undefined,
                  }}
                >
                  {product.title}
                </Typography>
                <Typography sx={{ ...readoutSx, fontSize: 12.5, flexShrink: 0 }}>
                  {faToman(product.revenue)}
                </Typography>
              </Stack>

              <Stack direction="row" alignItems="center" gap={1}>
                <Box
                  sx={{
                    flex: 1,
                    height: MARK.barThickness,
                    borderRadius: MARK.barRadius,
                    bgcolor: 'divider',
                    overflow: 'hidden',
                  }}
                >
                  <Box
                    sx={{
                      width: `${(product.revenue / max) * 100}%`,
                      height: '100%',
                      borderRadius: MARK.barRadius,
                      bgcolor: 'secondary.main',
                    }}
                  />
                </Box>
                {typeof product.quantity === 'number' ? (
                  <Typography sx={{ fontSize: 11.5, color: 'text.secondary', flexShrink: 0 }}>
                    {faNumber(product.quantity)} فروش
                  </Typography>
                ) : null}
              </Stack>
            </Stack>
          ))
        )}
      </Stack>
    </Stack>
  );
}
