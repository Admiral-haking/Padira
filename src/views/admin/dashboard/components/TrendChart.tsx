'use client';

import { Box, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import { MARK, faToman, readoutSx } from '../dashboard-tokens';

type TrendChartProps = {
  data: number[];
  labels: string[];
  /** Theme colour token for the line. */
  color?: string;
  /** Formats the value in the tooltip and the y-extremes. */
  format?: (value: number) => string;
  height?: number;
};

const VIEW_W = 600;
const PAD_Y = 12;

/**
 * Single-series trend line with a crosshair tooltip.
 *
 * Rewritten from the old area chart, which filled under the line with a
 * two-stop gradient and drew a 4px stroke through a radial glow. Both are
 * decoration that competes with the data: the fill implies an integral nobody is
 * reading, and the glow blurs the exact pixel the value sits on.
 *
 * What replaced them: a 2px line, dots only on hover, a recessive baseline, and
 * a tooltip — because an HTML chart is interactive and a value should be
 * readable exactly, not estimated off an axis.
 */
export default function TrendChart({
  data,
  labels,
  color = 'secondary.main',
  format = faToman,
  height = 180,
}: TrendChartProps) {
  const [active, setActive] = useState<number | null>(null);

  if (data.length === 0 || labels.length === 0) {
    return (
      <Stack alignItems="center" justifyContent="center" sx={{ minHeight: height }}>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          داده‌ای برای این بازه موجود نیست.
        </Typography>
      </Stack>
    );
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const plotH = height - PAD_Y * 2;

  const xAt = (index: number) =>
    data.length > 1 ? (index / (data.length - 1)) * VIEW_W : VIEW_W / 2;
  const yAt = (value: number) => PAD_Y + plotH - ((value - min) / range) * plotH;

  const linePoints = data.map((value, index) => `${xAt(index)},${yAt(value)}`).join(' ');
  const activeValue = active !== null ? data[active] : undefined;

  return (
    <Stack spacing={1}>
      <Box sx={{ position: 'relative' }}>
        <Box
          component="svg"
          viewBox={`0 0 ${VIEW_W} ${height}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`روند ${labels.length} دوره، از ${format(data[0])} تا ${format(data[data.length - 1])}`}
          onMouseLeave={() => setActive(null)}
          sx={{ width: '100%', height, display: 'block', overflow: 'visible' }}
        >
          {/* Recessive baseline. No gridlines: with one series and a tooltip they
              would be four more strokes competing with the single real one. */}
          <line
            x1={0}
            y1={height - PAD_Y}
            x2={VIEW_W}
            y2={height - PAD_Y}
            stroke="var(--mui-palette-divider)"
            strokeWidth={1}
          />

          <Box
            component="polyline"
            points={linePoints}
            fill="none"
            strokeWidth={MARK.lineWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            sx={{ stroke: color }}
          />

          {active !== null ? (
            <>
              <line
                x1={xAt(active)}
                y1={PAD_Y}
                x2={xAt(active)}
                y2={height - PAD_Y}
                stroke="var(--mui-palette-divider)"
                strokeWidth={1}
              />
              <Box
                component="circle"
                cx={xAt(active)}
                cy={yAt(data[active])}
                r={MARK.dotRadius}
                // 2px surface ring so the dot stays legible over the line.
                stroke="var(--mui-palette-background-paper)"
                strokeWidth={2}
                sx={{ fill: color }}
              />
            </>
          ) : null}

          {/* Invisible hit slabs — a hit target far bigger than the mark. */}
          {data.map((_, index) => (
            <rect
              key={index}
              x={index === 0 ? 0 : xAt(index) - VIEW_W / (data.length - 1 || 1) / 2}
              y={0}
              width={VIEW_W / (data.length - 1 || 1)}
              height={height}
              fill="transparent"
              onMouseEnter={() => setActive(index)}
            />
          ))}
        </Box>
      </Box>

      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{labels[0]}</Typography>
        {/* The readout replaces per-point labels: one value, the one being pointed at. */}
        <Typography sx={{ ...readoutSx, fontSize: 13 }}>
          {active !== null && activeValue !== undefined
            ? `${labels[active]}: ${format(activeValue)}`
            : format(data[data.length - 1])}
        </Typography>
        <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
          {labels[labels.length - 1]}
        </Typography>
      </Stack>
    </Stack>
  );
}
