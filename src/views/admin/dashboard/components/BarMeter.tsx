import { Box, Stack, Tooltip, Typography } from '@mui/material';

import { MARK, faNumber, faPercent, readoutSx } from '../dashboard-tokens';

type BarMeterProps = {
  label: string;
  value: number;
  /** Denominator. When omitted the bar is treated as an already-computed percent. */
  total?: number;
  /** Theme colour token for the fill, e.g. `success.main`. */
  color?: string;
  /** Optional text to the left of the bar; defaults to "value از total". */
  valueLabel?: string;
  /** Rendered inside the hover tooltip; the bar always gets one. */
  hint?: string;
};

/**
 * One horizontal magnitude bar.
 *
 * Replaces the customised MUI `LinearProgress` the old rail used. The differences
 * that matter: the track is a flat divider-toned rail rather than a tinted glow,
 * the fill carries a 4px rounded data-end anchored to the baseline, and the value
 * is printed beside the bar instead of being inferred from bar length alone —
 * the dataviz rule that a magnitude readable only by eyeballing a fill is not
 * readable.
 */
export default function BarMeter({
  label,
  value,
  total,
  color = 'secondary.main',
  valueLabel,
  hint,
}: BarMeterProps) {
  const percent = total && total > 0 ? (value / total) * 100 : value;
  const clamped = Math.min(100, Math.max(0, percent));
  const printed =
    valueLabel ?? (total ? `${faNumber(value)} از ${faNumber(total)}` : faPercent(percent));

  return (
    <Stack spacing={0.75}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1}>
        <Typography sx={{ fontSize: 12.5, color: 'text.secondary', minWidth: 0 }}>
          {label}
        </Typography>
        <Typography sx={{ ...readoutSx, fontSize: 13, flexShrink: 0 }}>{printed}</Typography>
      </Stack>

      <Tooltip title={hint ?? `${label}: ${printed}`} placement="top" arrow>
        <Box
          role="meter"
          aria-label={label}
          aria-valuenow={Math.round(clamped)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={printed}
          sx={{
            height: MARK.barThickness,
            borderRadius: MARK.barRadius,
            bgcolor: 'divider',
            overflow: 'hidden',
            cursor: 'default',
          }}
        >
          <Box
            sx={{
              width: `${clamped}%`,
              height: '100%',
              borderRadius: MARK.barRadius,
              bgcolor: color,
              transition: 'width 260ms ease',
            }}
          />
        </Box>
      </Tooltip>
    </Stack>
  );
}
