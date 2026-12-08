'use client';

import type { ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { adminReadoutSx, faPercent } from './admin-tokens';
import type { StatusTone } from './status-badge';

const TONE_COLOR: Record<StatusTone, string> = {
  success: 'var(--success)',
  warning: 'var(--warning)',
  critical: 'var(--destructive)',
  info: 'var(--accent)',
  neutral: 'var(--muted-foreground)',
};

export interface StatTileProps {
  label: string;
  /** Headline figure. Pre-formatted so the caller controls units and digits. */
  value: ReactNode;
  hint?: ReactNode;
  /** 0–100. Draws the share bar and its caption. */
  share?: number;
  shareLabel?: string;
  tone?: StatusTone;
  icon?: ReactNode;
}

/** Shared admin KPI tile built on the same flat card language as the storefront. */
export default function StatTile({
  label,
  value,
  hint,
  share,
  shareLabel,
  tone = 'neutral',
  icon,
}: StatTileProps) {
  const accent = TONE_COLOR[tone];
  const hasShare = typeof share === 'number' && Number.isFinite(share);
  const clamped = hasShare ? Math.min(100, Math.max(0, share)) : 0;

  return (
    <Card
      data-ui="admin-stat-tile"
      className="h-full min-w-0 gap-2 rounded-xl border-border bg-card p-4 text-card-foreground shadow-none md:p-5"
      style={{ borderInlineStartWidth: 3, borderInlineStartColor: accent }}
    >
      <div className="flex min-w-0 items-center gap-2">
        {icon ? (
          <span
            aria-hidden
            className="flex size-[18px] shrink-0 items-center"
            style={{ color: accent }}
          >
            {icon}
          </span>
        ) : null}
        <span className="min-w-0 text-xs font-bold leading-6 text-muted-foreground">{label}</span>
      </div>

      <p
        className="text-[1.15rem] font-extrabold tabular-nums md:text-[1.3rem]"
        style={adminReadoutSx}
      >
        {value}
      </p>

      {hint ? <p className="text-xs leading-7 text-muted-foreground">{hint}</p> : null}

      {hasShare ? (
        <div className="mt-auto space-y-1 pt-1">
          <div
            role="progressbar"
            aria-valuenow={Math.round(clamped)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={shareLabel ?? label}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{ width: `${clamped}%`, backgroundColor: accent }}
            />
          </div>
          <p className={cn('text-xs text-muted-foreground')}>
            {shareLabel ?? `سهم ${faPercent(clamped)} از کل`}
          </p>
        </div>
      ) : null}
    </Card>
  );
}
