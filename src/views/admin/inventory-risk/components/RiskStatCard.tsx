'use client';

import type { ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import { numberFormatter } from '../inventory-risk-types';

const TONES = {
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
  warning: 'border-amber-500/30 bg-amber-500/5 text-amber-800',
  info: 'border-sky-500/30 bg-sky-500/5 text-sky-800',
  success: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-800',
} as const;

export default function RiskStatCard({
  label,
  value,
  color,
  icon,
  hint,
}: {
  label: string;
  value: number;
  color: keyof typeof TONES;
  icon: ReactNode;
  hint?: string;
}) {
  return (
    <Card className={`h-full p-4 ${TONES[color]}`}>
      <div className="flex items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-background/70 [&>svg]:size-5">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-xl font-black leading-tight">{numberFormatter.format(value)}</div>
          {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
        </div>
      </div>
    </Card>
  );
}
