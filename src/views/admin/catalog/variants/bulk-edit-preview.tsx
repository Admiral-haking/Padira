'use client';

import { Box, Stack, Typography } from '@mui/material';
import { faNumber } from '@/components/admin/admin-tokens';

export type BulkEditPreviewRow = {
  id: string;
  title?: string;
  status: string;
  reason?: string;
  before: any;
  after: any;
};

export function BulkEditPreview({ rows }: { rows: BulkEditPreviewRow[] }) {
  if (!rows.length) return null;

  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ px: 1.5, py: 1, bgcolor: 'action.hover' }}>
        <Typography variant="subtitle2">پیش‌نمایش واقعی اعمال</Typography>
        <Typography variant="caption" color="text.secondary">
          عددهای زیر قبل از ارسال به سایت یا مارکت‌پلیس محاسبه و کنترل شده‌اند.
        </Typography>
      </Box>
      <Stack divider={<Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }} />}>
        {rows.slice(0, 20).map((row) => {
          const before = row.before ?? {};
          const after = row.after ?? {};
          const discount = after.discount;
          return (
            <Box
              key={row.id}
              sx={{ px: 1.5, py: 1, bgcolor: row.status === 'ready' ? 'success.50' : 'error.50' }}
            >
              <Typography variant="body2" fontWeight={700} noWrap>
                {row.title || row.id}
              </Typography>
              <Stack direction="row" gap={1.5} flexWrap="wrap" sx={{ mt: 0.5 }}>
                {after.price !== undefined ? (
                  <Typography variant="caption">
                    قیمت: {faNumber(before.price)} ← {faNumber(after.price)}
                  </Typography>
                ) : null}
                {discount ? (
                  <Typography variant="caption" color="secondary.main">
                    {Array.isArray(after.sitePrices) && after.sitePrices.length > 0
                      ? after.sitePrices
                          .map(
                            (site: {
                              site?: string;
                              finalPrice?: number;
                              discountAmount?: number;
                            }) =>
                              `${site.site ?? 'سایت'}: نهایی ${faNumber(site.finalPrice ?? 0)}، تخفیف ${faNumber(site.discountAmount ?? 0)}`,
                          )
                          .join(' | ')
                      : `تخفیف نهایی: ${faNumber(discount.finalPrice)} ${discount.percent ? `(${faNumber(discount.percent)}٪)` : ''}`}
                  </Typography>
                ) : null}
                <Typography
                  variant="caption"
                  color={row.status === 'ready' ? 'success.main' : 'error.main'}
                >
                  {row.status === 'ready' ? 'آماده' : row.reason || 'رد شد'}
                </Typography>
              </Stack>
            </Box>
          );
        })}
      </Stack>
      {rows.length > 20 ? (
        <Typography variant="caption" sx={{ display: 'block', p: 1 }} color="text.secondary">
          ۲۰ مورد اول نمایش داده شد؛ اعمال روی همهٔ {faNumber(rows.length)} مورد انجام می‌شود.
        </Typography>
      ) : null}
    </Box>
  );
}
