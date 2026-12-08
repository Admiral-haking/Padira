'use client';

import { AlertCircle, CheckCircle2, Circle, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/** Status is always communicated with icon, label and a restrained tint. */
export type StatusTone = 'success' | 'warning' | 'critical' | 'info' | 'neutral';

const TONE_ICON = {
  success: CheckCircle2,
  warning: TriangleAlert,
  critical: AlertCircle,
  info: Info,
  neutral: Circle,
} as const;

export const badgeToneClasses: Record<StatusTone, string> = {
  success: 'border-success/40 bg-success/10 text-success-foreground',
  warning: 'border-warning/50 bg-warning/15 text-warning-foreground',
  critical: 'border-destructive/40 bg-destructive/10 text-destructive',
  info: 'border-primary/30 bg-primary/10 text-foreground',
  neutral: 'border-border bg-muted text-muted-foreground',
};

export interface StatusBadgeProps {
  tone?: StatusTone;
  label: ReactNode;
  /** Overrides the tone's default icon; `null` drops it (already-iconed rows). */
  icon?: ReactNode | null;
  size?: 'small' | 'medium';
  /** Fills the available inline width — used inside stacked mobile cards. */
  fullWidth?: boolean;
  title?: string;
}

export default function StatusBadge({
  tone = 'neutral',
  label,
  icon,
  size = 'small',
  fullWidth = false,
  title,
}: StatusBadgeProps) {
  const ToneIcon = TONE_ICON[tone];
  const small = size === 'small';

  return (
    <Badge
      variant="outline"
      title={title}
      className={cn(
        badgeToneClasses[tone],
        'max-w-full min-w-0 whitespace-normal leading-relaxed',
        small ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm',
        fullWidth && 'flex w-full justify-start',
      )}
    >
      {icon === null ? null : (
        <span className="flex shrink-0 items-center">
          {icon ?? <ToneIcon aria-hidden className="size-3" />}
        </span>
      )}
      <span className="min-w-0 font-bold [overflow-wrap:anywhere]">{label}</span>
    </Badge>
  );
}
