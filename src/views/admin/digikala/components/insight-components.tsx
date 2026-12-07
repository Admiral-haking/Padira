'use client';

import { Box, Card, CardContent, Skeleton, Stack, Tooltip, Typography } from '@mui/material';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import TrendingDownRoundedIcon from '@mui/icons-material/TrendingDownRounded';
import { type ChartItem, toman, n } from './insight-helpers';

export function KpiCard({
  title,
  value,
  sub,
  pct,
  icon,
  color,
  loading,
}: {
  title: string;
  value: string;
  sub?: string;
  pct?: number;
  icon: React.ReactNode;
  color: string;
  loading?: boolean;
}) {
  const pctColor = pct == null ? undefined : pct >= 0 ? 'success.main' : 'error.main';
  return (
    <Card variant="outlined" sx={{ flex: 1, minWidth: 160 }}>
      <CardContent sx={{ p: '12px !important' }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1}>
          <Stack spacing={0.5} flex={1}>
            <Typography variant="caption" color="text.secondary">
              {title}
            </Typography>
            {loading ? (
              <Skeleton width="70%" height={32} />
            ) : (
              <Typography variant="h5" fontWeight={800} color={color}>
                {value}
              </Typography>
            )}
            {!loading && (sub || pct != null) && (
              <Stack direction="row" gap={0.5} alignItems="center">
                {pct != null && (
                  <>
                    {pct >= 0 ? (
                      <TrendingUpRoundedIcon sx={{ fontSize: 14, color: 'success.main' }} />
                    ) : (
                      <TrendingDownRoundedIcon sx={{ fontSize: 14, color: 'error.main' }} />
                    )}
                    <Typography variant="caption" color={pctColor}>
                      {Math.abs(pct)}%
                    </Typography>
                  </>
                )}
                {sub && (
                  <Typography variant="caption" color="text.disabled">
                    {sub}
                  </Typography>
                )}
              </Stack>
            )}
          </Stack>
          <Box sx={{ color, opacity: 0.7, mt: 0.25 }}>{icon}</Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

export function MiniBarChart({
  items,
  valueKey,
  color,
}: {
  items: ChartItem[];
  valueKey: 'revenue' | 'orders';
  color: string;
}) {
  if (!items.length) return null;
  const values = items.map((it) => it[valueKey]);
  const max = Math.max(...values, 1);

  return (
    <Stack direction="row" alignItems="flex-end" gap="3px" sx={{ height: 80, px: 0.5 }}>
      {items.map((it, i) => {
        const val = values[i];
        const pct = (val / max) * 100;
        return (
          <Tooltip
            key={i}
            title={
              <Stack>
                <Typography variant="caption">{it.label}</Typography>
                <Typography variant="caption" fontWeight={700}>
                  {valueKey === 'revenue' ? `${toman(val)} تومان` : n(val)}
                </Typography>
              </Stack>
            }
            arrow
          >
            <Box
              sx={{
                flex: 1,
                bgcolor: color,
                borderRadius: '3px 3px 0 0',
                height: `${Math.max(pct, 3)}%`,
                opacity: 0.7 + (i / items.length) * 0.3,
                transition: 'height .3s',
                cursor: 'default',
                '&:hover': { opacity: 1 },
              }}
            />
          </Tooltip>
        );
      })}
    </Stack>
  );
}
