'use client';

import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import { Box, Chip, Stack, Typography } from '@mui/material';

import { dateFormatter } from '../dashboard-helpers';
import {
  dashboardCardPadding,
  dashboardCardSx,
  faNumber,
  faPercent,
  readoutSx,
} from '../dashboard-tokens';
import BarMeter from './BarMeter';

/**
 * The dashboard header: who/when on one side, three live figures on the other.
 *
 * Rewritten from the neon console rail. What went, and why:
 *
 * - The lit top edge, the two-layer glow and the per-segment border tinted with
 *   the accent channel. A rail whose dividers glow competes with the figures it
 *   separates; `divider` does the same job silently.
 * - The pulsing "live" dot. It animated forever regardless of whether anything
 *   was actually streaming, so it carried no information — just motion next to
 *   numbers an operator is trying to read.
 * - The `.MuiPaper-elevation0` specificity workaround, which existed only to
 *   keep the theme's shadow from overwriting the glow. With no glow there is
 *   nothing to defend.
 */
function Readout({ label, value, suffix }: { label: string; value: string; suffix?: string }) {
  return (
    <Box sx={{ flex: '1 1 0', minWidth: { xs: 110, sm: 130 } }}>
      <Typography
        sx={{
          fontSize: 11.5,
          color: 'text.secondary',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {label}
      </Typography>
      <Stack direction="row" alignItems="baseline" gap={0.5} sx={{ mt: 0.5 }}>
        <Typography sx={{ ...readoutSx, fontSize: { xs: 20, md: 23 }, lineHeight: 1.2 }}>
          {value}
        </Typography>
        {suffix ? (
          <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{suffix}</Typography>
        ) : null}
      </Stack>
    </Box>
  );
}

export default function StatusRail({
  siteName,
  lastUpdatedLabel,
  now,
  conversionRate,
  ordersToday,
  paid,
  total,
}: {
  siteName: string;
  lastUpdatedLabel: string | null;
  now: Date;
  conversionRate: number;
  ordersToday: number;
  paid: number;
  total: number;
}) {
  return (
    <Box sx={{ ...dashboardCardSx, p: dashboardCardPadding }}>
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        gap={{ xs: 2, lg: 3 }}
        alignItems={{ lg: 'center' }}
      >
        <Box sx={{ flex: '1 1 auto', minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" useFlexGap>
            <Typography component="h1" sx={{ ...readoutSx, fontSize: { xs: 18, md: 21 } }}>
              نمای عملیاتی {siteName}
            </Typography>
            {lastUpdatedLabel ? (
              <Chip
                size="small"
                icon={<RefreshOutlinedIcon sx={{ fontSize: 15 }} />}
                label={`به‌روزرسانی ${lastUpdatedLabel}`}
                variant="outlined"
                sx={{ borderRadius: 1, fontSize: 11.5, borderColor: 'divider' }}
              />
            ) : null}
          </Stack>
          <Typography sx={{ mt: 0.75, fontSize: 12.5, color: 'text.secondary', lineHeight: 1.9 }}>
            امروز {dateFormatter.format(now)} — فروش، سفارش‌های باز و وضعیت پرداخت.
          </Typography>
        </Box>

        <Stack
          direction="row"
          gap={2}
          divider={<Box sx={{ width: '1px', bgcolor: 'divider', alignSelf: 'stretch' }} />}
          sx={{ flex: { lg: '0 0 auto' }, width: { xs: '100%', lg: 'auto' } }}
        >
          <Readout label="سفارش امروز" value={faNumber(ordersToday)} suffix="سفارش" />
          <Readout label="پرداخت‌شده" value={faNumber(paid)} suffix={`از ${faNumber(total)}`} />
          <Readout label="نرخ تبدیل ۳۰ روز" value={faPercent(conversionRate)} />
        </Stack>
      </Stack>

      {/* The conversion figure above is the headline; the meter gives it a scale
          to be read against, which a bare percentage does not have. */}
      <Box sx={{ mt: 2 }}>
        <BarMeter
          label="نرخ تبدیل بازدید به سفارش (۳۰ روز)"
          value={conversionRate}
          valueLabel={faPercent(conversionRate)}
          hint={`از هر ۱۰۰ بازدید، حدود ${faNumber(Math.round(conversionRate))} سفارش ثبت شده است.`}
        />
      </Box>
    </Box>
  );
}
