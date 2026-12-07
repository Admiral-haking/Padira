'use client';

import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import { Box, Divider, IconButton, Stack, Tooltip, Typography } from '@mui/material';

import type { AccentKey } from '../dashboard-helpers';
import {
  dashboardCardPadding,
  dashboardCardSx,
  faNumber,
  faPercent,
  faToman,
  readoutSx,
} from '../dashboard-tokens';
import BarMeter from './BarMeter';

/** Shape the controller's `fulfillmentStats` memo produces. */
type FulfillmentStat = {
  id: string;
  title: string;
  accentKey: AccentKey;
  progress: number;
  caption: string;
  detail: string;
};

type OrderStatusPanelProps = {
  stats: FulfillmentStat[];
  conversionRate: number;
  paidCount: number;
  salesToday: number;
  isFetching: boolean;
  onRefresh: () => void;
};

/**
 * Order distribution by status.
 *
 * Pulled out of the 656-line page view, where it was ~95 lines of inline JSX
 * with its own warning-tinted gradient surface and a hand-styled
 * `LinearProgress` per row. Each row is now a `BarMeter`, so the bar geometry
 * matches every other magnitude bar on the dashboard instead of being restyled
 * per call site.
 */
export default function OrderStatusPanel({
  stats,
  conversionRate,
  paidCount,
  salesToday,
  isFetching,
  onRefresh,
}: OrderStatusPanelProps) {
  return (
    <Stack sx={{ ...dashboardCardSx, p: dashboardCardPadding, height: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h2" sx={{ fontSize: 14.5, fontWeight: 800 }}>
            وضعیت سفارش‌ها
          </Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}>
            توزیع سفارش‌ها بر اساس وضعیت جاری
          </Typography>
        </Box>
        <Tooltip title="تازه‌سازی داده‌ها">
          <IconButton size="small" onClick={onRefresh} sx={{ color: 'text.secondary' }}>
            <RefreshOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>

      <Stack spacing={2} sx={{ mt: 2.5, flex: 1 }}>
        {stats.length > 0 ? (
          stats.map((item) => (
            <BarMeter
              key={item.id}
              label={item.title}
              value={item.progress}
              valueLabel={item.caption}
              color={`var(--mui-palette-${item.accentKey}-main)`}
              hint={item.detail}
            />
          ))
        ) : (
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            {isFetching ? 'در حال بارگذاری وضعیت سفارش‌ها…' : 'سفارشی برای نمایش وجود ندارد.'}
          </Typography>
        )}
      </Stack>

      <Divider sx={{ my: 2 }} />

      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1}>
        <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>میانگین نرخ تبدیل</Typography>
        <Typography sx={{ ...readoutSx, fontSize: 15 }}>{faPercent(conversionRate)}</Typography>
      </Stack>
      <Typography sx={{ fontSize: 11.5, color: 'text.secondary', mt: 0.75, lineHeight: 1.9 }}>
        {faNumber(paidCount)} سفارش به ارزش {faToman(salesToday)} تومان امروز پرداخت شده است.
      </Typography>
    </Stack>
  );
}
