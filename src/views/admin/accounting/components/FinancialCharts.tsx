import { money, percent } from '../financial-operations-utils';

export type FinancialSlice = { key: string; label: string; value: number; color: string };

export function DonutChart({ slices }: { slices: FinancialSlice[] }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  let cursor = 0;
  const gradient =
    total > 0
      ? slices
          .map((slice) => {
            const start = cursor;
            const end = cursor + (slice.value / total) * 100;
            cursor = end;
            return `${slice.color} ${start}% ${end}%`;
          })
          .join(', ')
      : 'hsl(var(--muted)) 0% 100%';

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div
        role="img"
        aria-label={`ترکیب مالی، مجموع ${money(total)} تومان`}
        className="relative size-36 shrink-0 rounded-full"
        style={{ background: `conic-gradient(${gradient})` }}
      >
        <div className="absolute inset-7 rounded-full bg-card" />
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
          <span className="text-xs text-muted-foreground">مجموع</span>
          <span className="text-lg font-bold tabular-nums">{money(total)}</span>
        </div>
      </div>
      <div className="w-full flex-1 space-y-2">
        {slices.length ? (
          slices.map((slice) => (
            <div key={slice.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate">{slice.label}</span>
              </span>
              <span className="shrink-0 text-muted-foreground">
                {percent(total ? (slice.value / total) * 100 : 0)}
              </span>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">داده‌ای برای نمایش نیست.</p>
        )}
      </div>
    </div>
  );
}

export function FloatingTrendChart({
  rows,
}: {
  rows: Array<{ _id: { month: string; code: string }; credit?: number; debit?: number }>;
}) {
  const points = rows.map((row, index) => ({
    key: `${row._id.month}-${row._id.code}-${index}`,
    label: row._id.month,
    code: row._id.code,
    value: Math.abs((row.credit ?? 0) - (row.debit ?? 0)),
  }));
  const max = Math.max(1, ...points.map((point) => point.value));
  const width = 520;
  const height = 190;
  const step = points.length > 1 ? width / (points.length - 1) : width;
  const path = points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'} ${index * step} ${height - 18 - (point.value / max) * 142}`,
    )
    .join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="220" role="img" aria-label="روند سود و هزینه">
        <defs>
          <linearGradient id="accountingTrendFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.24" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((line) => (
          <line
            key={line}
            x1="0"
            x2={width}
            y1={30 + line * 38}
            y2={30 + line * 38}
            stroke="hsl(var(--border))"
            strokeWidth="1"
          />
        ))}
        {points.length ? (
          <>
            <path d={`${path} L ${width} ${height} L 0 ${height} Z`} fill="url(#accountingTrendFill)" />
            <path d={path} fill="none" stroke="hsl(var(--primary))" strokeWidth="4" strokeLinecap="round" />
            {points.map((point, index) => {
              const x = index * step;
              const y = height - 18 - (point.value / max) * 142;
              return (
                <g key={point.key}>
                  <circle
                    cx={x}
                    cy={y}
                    r="7"
                    fill={point.code === '4101' ? '#16a34a' : '#dc2626'}
                    stroke="hsl(var(--background))"
                    strokeWidth="3"
                  />
                  <title>{`${point.label}: ${money(point.value)}`}</title>
                </g>
              );
            })}
          </>
        ) : null}
      </svg>
    </div>
  );
}
