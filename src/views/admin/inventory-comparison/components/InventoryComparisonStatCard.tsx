import { Box, Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

import type { PaletteColorKey } from '../inventory-comparison-types';
import { colorAlpha, colorVar, numberFormatter } from '../inventory-comparison-helpers';

export function InventoryComparisonStatCard({
  label,
  value,
  colorKey,
  icon,
  onClick,
}: {
  label: string;
  value: number;
  colorKey: PaletteColorKey;
  icon: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Paper
      elevation={0}
      onClick={onClick}
      sx={{
        p: 2,
        borderRadius: 3,
        border: '1px solid',
        borderColor: colorAlpha(colorKey, 0.24),
        bgcolor: colorAlpha(colorKey, 0.08),
        ...(onClick ? { cursor: 'pointer', '&:hover': { borderColor: colorVar(colorKey) } } : {}),
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="center">
        <Box
          sx={{
            width: 42,
            height: 42,
            display: 'grid',
            placeItems: 'center',
            borderRadius: 2,
            color: colorVar(colorKey),
            bgcolor: colorAlpha(colorKey, 0.14),
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="h6" fontWeight={950}>
            {numberFormatter.format(value)}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}
