import { Box, Paper, Stack, Typography } from '@mui/material';

import type { SummaryCardProps } from '../orders-types';
import { surfaceCardSx } from '@/theme/surface-tokens';

export default function SummaryCard({ icon, color, title, value, helper }: SummaryCardProps) {
  return (
    <Paper
      elevation={0}
      sx={{
        ...surfaceCardSx,
        position: 'relative',
        p: 1.25,
        border: `1px solid rgba(var(--mui-palette-${color}-mainChannel) / 0.12)`,
        overflow: 'hidden',
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: `rgba(var(--mui-palette-${color}-mainChannel) / 0.12)`,
            color: `var(--mui-palette-${color}-main)`,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Stack spacing={0.5}>
          <Typography variant="subtitle2" color="text.secondary">
            {title}
          </Typography>
          <Typography variant="h5" fontWeight={700}>
            {value}
          </Typography>
          {helper ? (
            <Typography variant="caption" color="text.secondary">
              {helper}
            </Typography>
          ) : null}
        </Stack>
      </Stack>
    </Paper>
  );
}
