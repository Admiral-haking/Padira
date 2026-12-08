import { dashboardColor, faPercent, readoutSx } from '../dashboard-tokens';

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

/** A single-value SVG ring gauge with an explicit text label. */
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
  const strokeColor = dashboardColor(color);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${label}: ${faPercent(clamped)}`}
          className="block size-full"
          style={{ transform: 'rotate(-90deg)' }}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--border)"
            strokeWidth={STROKE}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference - dash}`}
            style={{ transition: 'stroke-dasharray 300ms ease' }}
          />
        </svg>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            className="text-base font-extrabold tabular-nums"
            style={{ ...readoutSx, fontSize: size >= 88 ? 19 : 16 }}
          >
            {centerLabel ?? faPercent(clamped)}
          </span>
        </div>
      </div>

      <span className="text-center text-xs text-muted-foreground">{label}</span>
    </div>
  );
}
