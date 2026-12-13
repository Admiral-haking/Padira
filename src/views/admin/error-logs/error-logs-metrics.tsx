import type { ReactNode } from 'react';
import { Activity, CircleAlert } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import type { PaletteColorKey } from './error-logs-types';

const accents: Record<PaletteColorKey, string> = {
  primary: 'border-primary/20 bg-primary/5 text-primary',
  secondary: 'border-border bg-muted text-muted-foreground',
  info: 'border-sky-200 bg-sky-50 text-sky-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-950',
  error: 'border-destructive/20 bg-destructive/5 text-destructive',
};

export function StatCard({
  title,
  value,
  colorKey,
  icon,
  formatter,
}: {
  title: string;
  value: number;
  colorKey: PaletteColorKey;
  icon: ReactNode;
  formatter: Intl.NumberFormat;
}) {
  return (
    <Card className={'h-full transition-transform hover:-translate-y-0.5 ' + accents[colorKey]}>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-background/70">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="text-xl font-black tabular-nums">{formatter.format(value)}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/** Compact seven-day comparison of all log entries and errors. */
export function WeeklyTrendChart({
  daily,
}: {
  daily: Array<{ date: string; total: number; error: number }>;
}) {
  const max = Math.max(1, ...daily.map((day) => day.total));
  const dayFormatter = new Intl.DateTimeFormat('fa-IR', { weekday: 'short' });

  return (
    <Card className="h-full">
      <CardContent className="space-y-4 p-4">
        <h3 className="text-sm font-bold">روند خطاها در ۷ روز اخیر</h3>
        <div className="flex h-32 items-end justify-between gap-2" role="img" aria-label="نمودار لاگ‌ها و خطاها در هفت روز اخیر">
          {daily.map((day) => {
            const totalHeight = Math.round((day.total / max) * 96);
            const errorHeight = Math.round((day.error / max) * 96);
            let label = day.date.slice(5);
            try {
              label = dayFormatter.format(new Date(day.date + 'T00:00:00'));
            } catch {
              // Keep the compact date fallback.
            }

            return (
              <div
                key={day.date}
                title={day.date + ' — کل: ' + day.total + ' | خطا: ' + day.error}
                className="flex min-w-0 flex-1 flex-col items-center gap-1"
              >
                <div className="relative flex h-24 w-full max-w-7 items-end overflow-hidden rounded-t bg-muted">
                  <div
                    className="absolute inset-x-0 bottom-0 rounded-t bg-foreground/15"
                    style={{ height: Math.max(totalHeight, 2) }}
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 rounded-t bg-destructive"
                    style={{ height: Math.max(errorHeight, day.error ? 2 : 0) }}
                  />
                </div>
                <span className="max-w-full truncate text-[10px] text-muted-foreground">{label}</span>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Activity className="size-3.5" aria-hidden="true" /> کل لاگ‌ها
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CircleAlert className="size-3.5 text-destructive" aria-hidden="true" /> خطاها
          </span>
          <span className="sr-only">
            {daily.map((day) => day.date + ': ' + day.total + ' لاگ، ' + day.error + ' خطا').join('؛ ')}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
