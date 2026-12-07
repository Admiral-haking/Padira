'use client';

import { Box, Stack, Typography } from '@mui/material';

type Datum = { label: string; value: number; color?: string };

/** Dependency-free horizontal bar chart for small WMS dashboards. */
export default function WmsBarChart({ data, title }: { data: Datum[]; title?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const formatter = new Intl.NumberFormat('fa-IR');
  return (
    <Stack spacing={1}>
      {title && (
        <Typography variant="subtitle2" fontWeight={900}>
          {title}
        </Typography>
      )}
      {data.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          داده‌ای برای نمایش نیست.
        </Typography>
      )}
      {data.map((d) => (
        <Stack key={d.label} direction="row" spacing={1} alignItems="center">
          <Typography variant="caption" sx={{ width: 130, flexShrink: 0 }} noWrap>
            {d.label}
          </Typography>
          <Box
            sx={{
              flex: 1,
              bgcolor: 'action.hover',
              borderRadius: 1,
              overflow: 'hidden',
              height: 18,
            }}
          >
            <Box
              sx={{
                width: `${(d.value / max) * 100}%`,
                bgcolor: d.color ?? 'primary.main',
                height: '100%',
                minWidth: d.value > 0 ? 4 : 0,
                transition: 'width 0.4s',
              }}
            />
          </Box>
          <Typography variant="caption" fontWeight={800} sx={{ width: 44, textAlign: 'left' }}>
            {formatter.format(d.value)}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}
