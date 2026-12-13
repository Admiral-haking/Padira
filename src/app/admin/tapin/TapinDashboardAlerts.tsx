import { Alert } from '@/components/ui/alert';
import { memo } from 'react';
import { cn } from '@/lib/utils';

type SyncHealth = {
  enabled: boolean;
  lastResult: { error?: string; at: string; updated: number } | null;
};

export const TapinDashboardAlerts = memo(function TapinDashboardAlerts({
  error,
  warnings,
  syncHealth,
}: {
  error: string;
  warnings?: string[];
  syncHealth?: SyncHealth;
}) {
  return (
    <>
      {error ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          {error}
        </Alert>
      ) : null}
      {warnings?.length ? (
        <Alert className="border-amber-500/30 bg-amber-500/5 text-amber-900 dark:text-amber-100">
          برخی بخش‌های جانبی موقتاً پاسخ ندادند: {warnings.join('، ')}
        </Alert>
      ) : null}
      {syncHealth ? (
        <Alert
          role={syncHealth.lastResult?.error ? 'alert' : 'status'}
          className={cn(
            syncHealth.lastResult?.error
              ? 'border-destructive/30 bg-destructive/5 text-destructive'
              : syncHealth.enabled
                ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-900 dark:text-emerald-100'
                : 'border-amber-500/30 bg-amber-500/5 text-amber-900 dark:text-amber-100',
          )}
        >
          همگام‌سازی خودکار: {syncHealth.enabled ? 'فعال' : 'غیرفعال'}
          {syncHealth.lastResult
            ? ` — آخرین اجرا: ${syncHealth.lastResult.at}، ${syncHealth.lastResult.updated} تغییر`
            : ''}
          {syncHealth.lastResult?.error ? ` — ${syncHealth.lastResult.error}` : ''}
        </Alert>
      ) : null}
    </>
  );
});
