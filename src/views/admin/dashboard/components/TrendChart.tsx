'use client';

import { useState } from 'react';

import { dashboardColor, faToman, readoutSx } from '../dashboard-tokens';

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

/** Single-series trend line with a crosshair tooltip. */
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
      <div className="flex min-h-[180px] items-center justify-center">
        <p className="text-[0.8125rem] text-muted-foreground">داده‌ای برای این بازه موجود نیست.</p>
      </div>
    );
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const plotH = height - PAD_Y * 2;
  const lineColor = dashboardColor(color);

  const xAt = (index: number) =>
    data.length > 1 ? (index / (data.length - 1)) * VIEW_W : VIEW_W / 2;
  const yAt = (value: number) => PAD_Y + plotH - ((value - min) / range) * plotH;

  const linePoints = data.map((value, index) => `${xAt(index)},${yAt(value)}`).join(' ');
  const activeValue = active !== null ? data[active] : undefined;

  return (
    <div className="space-y-2">
      <div className="relative">
        <svg
          viewBox={`0 0 ${VIEW_W} ${height}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`روند ${labels.length} دوره، از ${format(data[0])} تا ${format(data[data.length - 1])}`}
          onMouseLeave={() => setActive(null)}
          className="block w-full overflow-visible"
          style={{ height }}
        >
          <line
            x1={0}
            y1={height - PAD_Y}
            x2={VIEW_W}
            y2={height - PAD_Y}
            stroke="var(--border)"
            strokeWidth={1}
          />

          <polyline
            points={linePoints}
            fill="none"
            stroke={lineColor}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />

          {active !== null ? (
            <>
              <line
                x1={xAt(active)}
                y1={PAD_Y}
                x2={xAt(active)}
                y2={height - PAD_Y}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <circle
                cx={xAt(active)}
                cy={yAt(data[active])}
                r={4}
                fill={lineColor}
                stroke="var(--card)"
                strokeWidth={2}
              />
            </>
          ) : null}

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
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.71875rem] text-muted-foreground">{labels[0]}</span>
        <span className="text-[0.8125rem] font-extrabold tabular-nums" style={readoutSx}>
          {active !== null && activeValue !== undefined
            ? `${labels[active]}: ${format(activeValue)}`
            : format(data[data.length - 1])}
        </span>
        <span className="text-[0.71875rem] text-muted-foreground">{labels[labels.length - 1]}</span>
      </div>
    </div>
  );
}
