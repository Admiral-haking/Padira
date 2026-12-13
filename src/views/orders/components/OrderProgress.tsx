import { ExternalLink, Route } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { Invoice } from '../orders-types';
import {
  buildDekapostTrackingUrl,
  getProgressFallback,
  getProgressIndex,
  progressSteps,
  statusMeta,
} from '../orders-helpers';

const colorClasses = {
  warning: { panel: 'border-warning/30 bg-warning/10', icon: 'bg-warning/20 text-warning-foreground', bar: 'bg-warning' },
  success: { panel: 'border-success/30 bg-success/10', icon: 'bg-success/15 text-success', bar: 'bg-success' },
  error: { panel: 'border-destructive/30 bg-destructive/5', icon: 'bg-destructive/10 text-destructive', bar: 'bg-destructive' },
  info: { panel: 'border-primary/20 bg-primary/5', icon: 'bg-primary/10 text-primary', bar: 'bg-primary' },
} as const;

export default function OrderProgress({ order }: { order: Invoice }) {
  const meta = statusMeta[order.status] ?? statusMeta.pending;
  const colors = colorClasses[meta.palette];
  const progressIndex = getProgressIndex(order.progress?.current);
  const trackingCode = order.progress?.packagedPostedTrackingNumber?.trim();
  const trackingUrl = buildDekapostTrackingUrl(trackingCode);
  const latestProgress = progressIndex >= 0 ? progressSteps[progressIndex] : null;
  const fallbackProgress = getProgressFallback(order);
  const progressValue =
    progressIndex >= 0 && order.status !== 'pending' && order.status !== 'draft'
      ? ((progressIndex + 1) / progressSteps.length) * 100
      : meta.progress;

  return (
    <section className={`space-y-3 rounded-lg border p-3 ${colors.panel}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`grid size-9 shrink-0 place-items-center rounded-md ${colors.icon}`}>
            <Route aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-bold">{latestProgress?.label ?? fallbackProgress.label}</p>
            <p className="truncate text-xs text-muted-foreground">
              {latestProgress?.helper ?? fallbackProgress.helper}
            </p>
          </div>
        </div>
        {trackingUrl ? (
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <a href={trackingUrl} target="_blank" rel="noopener noreferrer">
              رهگیری<ExternalLink aria-hidden="true" />
            </a>
          </Button>
        ) : null}
      </div>
      <div
        role="progressbar"
        aria-label="پیشرفت سفارش"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progressValue)}
        className="h-1.5 overflow-hidden rounded-full bg-background/80"
      >
        <div className={`h-full rounded-full transition-[width] ${colors.bar}`} style={{ width: `${progressValue}%` }} />
      </div>
    </section>
  );
}
