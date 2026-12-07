'use client';

import type { ReactNode } from 'react';

import StatTile from '@/components/admin/stat-tile';
import { faNumber, faPercent, faToman } from '@/components/admin/admin-tokens';

interface SellMetricsProps {
  amount: number;
  name: string;
  count: number;
  allCount: number;
  icon?: ReactNode;
}

/**
 * One marketplace's order count and revenue.
 *
 * These used to be `minHeight: 200` cards painted end-to-end in a per-service
 * colour taken from `@mui/material/colors` — `red[600]` for Digikala, `pink[600]`
 * for Snapp, `orange[600]` for Basalaam. Three warm hues at the same lightness,
 * side by side, each filling a 200px card: the strip read as a colour swatch
 * board, and the caption at `${color}99` (60% alpha) failed contrast outright.
 *
 * The service is now identified by its own icon and name — which it always had —
 * so the tile can be the same neutral card as every other figure in the admin.
 */
export default function SellMetrics({ amount, name, count, allCount, icon }: SellMetricsProps) {
  const share = allCount > 0 ? (count / allCount) * 100 : 0;
  return (
    <StatTile
      label={name}
      icon={icon}
      value={`${faNumber(count)} سفارش`}
      hint={faToman(amount)}
      share={share}
      shareLabel={`سهم ${faPercent(share)} از کل سفارش‌ها`}
    />
  );
}
