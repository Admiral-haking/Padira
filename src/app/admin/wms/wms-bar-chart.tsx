'use client';

type Datum = { label: string; value: number; color?: string };

/** Lightweight horizontal bars for small WMS dashboards. */
export default function WmsBarChart({ data, title }: { data: Datum[]; title?: string }) {
  const max = Math.max(1, ...data.map((datum) => datum.value));
  const formatter = new Intl.NumberFormat('fa-IR');

  return (
    <figure className="space-y-3" aria-label={title ?? 'نمودار انبار'} dir="rtl">
      {title && <figcaption className="font-bold">{title}</figcaption>}
      {data.length === 0 && <p className="text-sm text-muted-foreground">داده‌ای برای نمایش نیست.</p>}
      <div className="space-y-2">
        {data.map((datum) => (
          <div key={datum.label} className="flex items-center gap-2">
            <span className="w-32 shrink-0 truncate text-xs">{datum.label}</span>
            <div className="h-4 flex-1 overflow-hidden rounded bg-muted">
              <div
                className="h-full min-w-0 rounded bg-primary transition-[width] duration-300"
                style={{
                  width: `${(datum.value / max) * 100}%`,
                  minWidth: datum.value > 0 ? 4 : 0,
                  backgroundColor: datum.color,
                }}
              />
            </div>
            <span className="w-11 text-start text-xs font-extrabold">
              {formatter.format(datum.value)}
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}
