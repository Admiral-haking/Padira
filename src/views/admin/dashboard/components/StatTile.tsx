'use client';

import { ArrowDown, ArrowUp, Minus } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { StatCardItem } from '../dashboard-helpers';
import {
  dashboardAccentColor,
  dashboardColor,
  faNumber,
  faToman,
  MARK,
  readoutSx,
} from '../dashboard-tokens';

/** Below this the change reads as noise and is shown as flat. */
const FLAT_THRESHOLD = 0.5;

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 24 - ((value - min) / range) * 24;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      aria-hidden
      className="block h-6 w-[78px] shrink-0"
    >
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={MARK.lineWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** One KPI tile: label, figure, change, and an optional sparkline. */
export default function StatTile({ item, lead = false }: { item: StatCardItem; lead?: boolean }) {
  const accent = dashboardAccentColor(item.accentKey);
  const trend = Array.isArray(item.trend) ? item.trend : [];
  const flat = Math.abs(item.change) < FLAT_THRESHOLD;
  const up = item.change > 0;
  const ChangeIcon = flat ? Minus : up ? ArrowUp : ArrowDown;
  const changeClass = flat ? 'text-muted-foreground' : up ? 'text-success' : 'text-destructive';
  const Icon = item.icon;

  return (
    <Card
      data-ui="admin-stat-tile"
      className={cn(
        'h-full min-w-0 gap-4 border-border bg-card p-4 text-card-foreground shadow-none',
        lead && 'md:p-5',
      )}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: accent }}
        />
        <p className="min-w-0 flex-1 text-[0.781rem] text-muted-foreground">{item.title}</p>
        <Icon aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
      </div>

      <div className="flex flex-1 items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p
            className={cn(
              'font-extrabold tracking-tight tabular-nums',
              lead ? 'text-[1.625rem] md:text-[2rem]' : 'text-[1.375rem]',
            )}
            style={readoutSx}
          >
            {item.suffix === 'تومان' ? faToman(item.metric) : faNumber(item.metric)}
            {item.suffix ? (
              <span className={cn('mr-1 text-muted-foreground', lead ? 'text-sm' : 'text-xs')}>
                {item.suffix}
              </span>
            ) : null}
          </p>

          <div className={cn('flex items-center gap-0.5', changeClass)}>
            <ChangeIcon aria-hidden className="size-[15px]" />
            <span className="text-[0.781rem] font-extrabold tabular-nums" style={readoutSx}>
              {faNumber(Math.abs(item.change))}٪
            </span>
            <span className="mr-1 text-[0.71875rem] text-muted-foreground">نسبت به دوره قبل</span>
          </div>
        </div>

        <Sparkline values={trend} color={dashboardColor(accent)} />
      </div>
    </Card>
  );
}
