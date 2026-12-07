import { Box, Stack, Typography } from '@mui/material';

import { faPercent, readoutSx } from '../dashboard-tokens';

type DonutMeterProps = {
  label: string;
  /** 0–100. Values outside the range are clamped rather than drawn past the ring. */
  percent: number;
  /** Theme colour token for the arc. */
  color?: string;
  /** Big text in the middle; defaults to the percentage. */
  centerLabel?: string;
  size?: number;
};

/** Ring thickness. Thin enough to read as a gauge, not as a pie with a hole. */
const STROKE = 8;

/**
 * A single-value ring gauge.
 *
 * Drawn as an SVG arc with `stroke-dasharray` rather than a `conic-gradient`,
 * which is what the old console used: a conic fill has a hard seam at 0° and
 * cannot carry a rounded cap, so a small percentage rendered as a ragged wedge.
 *
 * Deliberately one value only. A ring split into several categories is a pie
 * chart, which loses to a bar list at every size — if more than one share needs
 * comparing, use `BarMeter`.
 */
export default function DonutMeter({
  label,
  percent,
  color = 'secondary.main',
  centerLabel,
  size = 92,
}: DonutMeterProps) {
  const clamped = Math.min(100, Math.max(0, percent));
  const radius = (size - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (clamped / 100) * circumference;

  return (
    <Stack alignItems="center" spacing={1}>
      <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <Box
          component="svg"
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${label}: ${faPercent(clamped)}`}
          sx={{ width: '100%', height: '100%', display: 'block', transform: 'rotate(-90deg)' }}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--mui-palette-divider)"
            strokeWidth={STROKE}
          />
          <Box
            component="circle"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={STROKE}
            // Rounded cap so a small value still reads as a deliberate arc.
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference - dash}`}
            sx={{ stroke: color, transition: 'stroke-dasharray 300ms ease' }}
          />
        </Box>

        <Stack
          alignItems="center"
          justifyContent="center"
          sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          <Typography sx={{ ...readoutSx, fontSize: size >= 88 ? 19 : 16 }}>
            {centerLabel ?? faPercent(clamped)}
          </Typography>
        </Stack>
      </Box>

      <Typography sx={{ fontSize: 12, color: 'text.secondary', textAlign: 'center' }}>
        {label}
      </Typography>
    </Stack>
  );
}
