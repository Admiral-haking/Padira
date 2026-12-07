import { Box, Paper, Stack, Typography } from '@mui/material';
import { type ReactNode } from 'react';

import {
  numberFormatter,
  colorVar,
  colorAlpha,
  type PaletteColorKey,
} from '../marketplace-health-helpers';

export default function SummaryCard({
  icon,
  label,
  value,
  colorKey,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  colorKey: PaletteColorKey;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: 1,
        border: '1px solid',
        borderColor: colorAlpha(colorKey, 0.22),
        bgcolor: colorAlpha(colorKey, 0.08),
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.25}>
        <Box
          sx={{
            width: 42,
            height: 42,
            borderRadius: 1,
            display: 'grid',
            placeItems: 'center',
            color: colorVar(colorKey),
            bgcolor: colorAlpha(colorKey, 0.13),
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="h6" fontWeight={900}>
            {numberFormatter.format(value)}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}
