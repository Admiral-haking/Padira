import { Paper, Typography } from '@mui/material';

import { numberFormatter } from '../marketplace-health-helpers';

export default function MetricPill({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: number;
  tone?: 'default' | 'warning' | 'danger';
}) {
  const colorKey = tone === 'danger' ? 'error' : tone === 'warning' ? 'warning' : 'text';
  const colorVar =
    colorKey === 'text' ? 'var(--mui-palette-text-primary)' : `var(--mui-palette-${colorKey}-main)`;
  const colorChannel =
    colorKey === 'text'
      ? 'var(--mui-palette-text-primaryChannel)'
      : `var(--mui-palette-${colorKey}-mainChannel)`;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.25,
        borderRadius: 1,
        border: '1px solid',
        borderColor: `rgba(${colorChannel} / 0.22)`,
        bgcolor: `rgba(${colorChannel} / 0.07)`,
      }}
    >
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="subtitle1" fontWeight={900} sx={{ color: colorVar }}>
        {numberFormatter.format(value)}
      </Typography>
    </Paper>
  );
}
