'use client';

import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import { Box, Stack, Typography } from '@mui/material';

import type { StatCardItem } from '../dashboard-helpers';
import {
  MARK,
  dashboardCardPadding,
  dashboardCardSx,
  faNumber,
  faToman,
  readoutSx,
} from '../dashboard-tokens';

/** Below this the change reads as noise and is shown as flat. */
const FLAT_THRESHOLD = 0.5;

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 24 - ((value - min) / range) * 24;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <Box
      component="svg"
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      aria-hidden
      sx={{ width: 78, height: 24, display: 'block', flexShrink: 0 }}
    >
      {/* Line only. The old tile filled the area under a two-stop gradient, which
          implies an integral nobody reads and darkens the tile behind the figure. */}
      <Box
        component="polyline"
        points={points}
        fill="none"
        strokeWidth={MARK.lineWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        sx={{ stroke: color }}
      />
    </Box>
  );
}

/**
 * One KPI tile: label, figure, change, and an optional sparkline.
 *
 * Replaces `StatCard`, which wrapped every figure in a per-accent gradient
 * surface, a radial wash and a two-layer glow. The figure is the point of a KPI
 * tile, so it gets the only visual weight here; the accent survives as a single
 * dot beside the label and as the sparkline stroke.
 *
 * The direction arrow is not decorative — the change value is red/green, and
 * red↔amber measured ΔE 14.4 in this palette, so colour alone cannot carry it.
 */
export default function StatTile({ item, lead = false }: { item: StatCardItem; lead?: boolean }) {
  const accent = `var(--mui-palette-${item.accentKey}-main)`;
  const trend = Array.isArray(item.trend) ? item.trend : [];
  const flat = Math.abs(item.change) < FLAT_THRESHOLD;
  const up = item.change > 0;
  const ChangeIcon = flat
    ? RemoveRoundedIcon
    : up
      ? ArrowUpwardRoundedIcon
      : ArrowDownwardRoundedIcon;
  const changeColor = flat ? 'text.secondary' : up ? 'success.main' : 'error.main';
  const Icon = item.icon;

  return (
    <Stack
      spacing={lead ? 1.5 : 1.25}
      sx={{ ...dashboardCardSx, p: dashboardCardPadding, height: '100%' }}
    >
      <Stack direction="row" alignItems="center" gap={1}>
        <Box
          aria-hidden
          sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: accent, flexShrink: 0 }}
        />
        <Typography sx={{ fontSize: 12.5, color: 'text.secondary', minWidth: 0, flex: 1 }}>
          {item.title}
        </Typography>
        <Icon sx={{ fontSize: 18, color: 'text.disabled', flexShrink: 0 }} />
      </Stack>

      <Stack
        direction="row"
        alignItems="flex-end"
        justifyContent="space-between"
        gap={1.5}
        sx={{ flex: 1 }}
      >
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <Typography sx={{ ...readoutSx, fontSize: lead ? { xs: 26, md: 32 } : 22 }}>
            {item.suffix === 'تومان' ? faToman(item.metric) : faNumber(item.metric)}
            {item.suffix ? (
              <Typography
                component="span"
                sx={{ fontSize: lead ? 14 : 12, fontWeight: 600, color: 'text.secondary', mr: 0.5 }}
              >
                {item.suffix}
              </Typography>
            ) : null}
          </Typography>

          <Stack direction="row" alignItems="center" gap={0.25} sx={{ color: changeColor }}>
            <ChangeIcon sx={{ fontSize: 15 }} />
            <Typography sx={{ ...readoutSx, fontSize: 12.5 }}>
              {faNumber(Math.abs(item.change))}٪
            </Typography>
            <Typography sx={{ fontSize: 11.5, color: 'text.secondary', mr: 0.5 }}>
              نسبت به دوره قبل
            </Typography>
          </Stack>
        </Stack>

        <Sparkline values={trend} color={accent} />
      </Stack>
    </Stack>
  );
}
