import { dashboardColor, faNumber, faPercent, readoutSx } from '../dashboard-tokens';

type BarMeterProps = {
  label: string;
  value: number;
  /** Denominator. When omitted the bar is treated as an already-computed percent. */
  total?: number;
  /** Theme colour token for the fill, e.g. `secondary.main`. */
  color?: string;
  /** Optional text to the left of the bar; defaults to "value از total". */
  valueLabel?: string;
  /** Rendered as a native tooltip; the bar always gets one. */
  hint?: string;
};

/** One horizontal magnitude bar with an explicit, accessible numeric readout. */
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
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 text-[0.781rem] text-muted-foreground">{label}</span>
        <span className="shrink-0 text-[0.8125rem] font-extrabold tabular-nums" style={readoutSx}>
          {printed}
        </span>
      </div>

      <div
        role="meter"
        aria-label={label}
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={printed}
        title={hint ?? `${label}: ${printed}`}
        className="h-2 overflow-hidden rounded bg-muted"
      >
        <div
          className="h-full rounded transition-[width] duration-300 ease-out"
          style={{ width: `${clamped}%`, backgroundColor: dashboardColor(color) }}
        />
      </div>
    </div>
  );
}
