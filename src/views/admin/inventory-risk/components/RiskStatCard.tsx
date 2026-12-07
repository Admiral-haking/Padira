'use client';

import { Box, Paper, Stack, Typography } from '@mui/material';

import { numberFormatter } from '../inventory-risk-types';

export default function RiskStatCard({
  label,
  value,
  color,
  icon,
  hint,
}: {
  label: string;
  value: number;
  color: 'error' | 'warning' | 'info' | 'success';
  icon: React.ReactNode;
  hint?: string;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        height: '100%',
        borderRadius: 2,
        border: 1,
        borderColor: `rgba(var(--mui-palette-${color}-mainChannel) / 0.28)`,
        bgcolor: `rgba(var(--mui-palette-${color}-mainChannel) / 0.08)`,
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="center">
        <Box
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            borderRadius: 1.5,
            display: 'grid',
            placeItems: 'center',
            color: `var(--mui-palette-${color}-main)`,
            bgcolor: `rgba(var(--mui-palette-${color}-mainChannel) / 0.14)`,
          }}
        >
          {icon}
        </Box>
        <Box minWidth={0}>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="h6" fontWeight={950} lineHeight={1.2}>
            {numberFormatter.format(value)}
          </Typography>
          {hint ? (
            <Typography variant="caption" color="text.secondary" display="block">
              {hint}
            </Typography>
          ) : null}
        </Box>
      </Stack>
    </Paper>
  );
}
