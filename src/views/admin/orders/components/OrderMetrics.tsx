'use client';

import { Box } from '@mui/material';

import StatTile from '@/components/admin/stat-tile';
import { faNumber, faPercent, faToman } from '@/components/admin/admin-tokens';

import { STATUS_LABELS, STATUS_TONES, type InvoiceStatus } from '../constants';

export interface StatusMetric {
  status: InvoiceStatus;
  count: number;
  revenue: number;
}

interface OrderMetricsProps {
  totalCount: number;
  metrics: StatusMetric[];
}

/**
 * The five per-status tiles.
 *
 * Previously a `Grid` of `xs:12 sm:6 md:4`, which left a lone tile stranded on
 * its own row at every width (5 into 3 and 5 into 2 both leave a remainder).
 * An auto-fit track with a 190px floor packs whatever fits and stretches the
 * last row instead of orphaning it.
 */
export default function OrderMetrics({ totalCount, metrics }: OrderMetricsProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fit, minmax(190px, 1fr))' },
        gap: { xs: 1.25, md: 1.5 },
        minWidth: 0,
      }}
    >
      {metrics.map((metric) => {
        const share = totalCount > 0 ? (metric.count / totalCount) * 100 : 0;
        return (
          <StatTile
            key={metric.status}
            tone={STATUS_TONES[metric.status]}
            label={STATUS_LABELS[metric.status]}
            value={`${faNumber(metric.count)} سفارش`}
            hint={faToman(metric.revenue)}
            share={share}
            shareLabel={`سهم ${faPercent(share)} از کل سفارش‌ها`}
          />
        );
      })}
    </Box>
  );
}
