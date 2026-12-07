import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';

import type { HolooAutoSyncHealth } from '@/services/holoo/auto-sync-sweep';

/**
 * The Holoo backlog is already visible on the dashboard and in the metrics
 * endpoint, but only to someone looking. A backlog that keeps growing means the
 * accounting side is drifting from the store — that is worth pushing to the
 * operator, not waiting for them to check.
 */

const DEFAULT_THRESHOLD = 20;
/** How long the same backlog level stays quiet after one alert. */
const DEFAULT_QUIET_HOURS = 6;

type AlertState = typeof globalThis & {
  __holooBacklogAlertAt?: number;
  __holooBacklogAlertLevel?: number;
};

const state = globalThis as AlertState;

export function holooBacklogAlertsEnabled(): boolean {
  return process.env.HOLOO_BACKLOG_ALERT_ENABLED !== 'false';
}

export function holooBacklogThreshold(): number {
  const parsed = Number(process.env.HOLOO_BACKLOG_ALERT_THRESHOLD);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_THRESHOLD;
  return Math.min(Math.floor(parsed), 10_000);
}

function quietMs(): number {
  const parsed = Number(process.env.HOLOO_BACKLOG_ALERT_QUIET_HOURS);
  const hours = !Number.isFinite(parsed) || parsed < 1 ? DEFAULT_QUIET_HOURS : Math.floor(parsed);
  return Math.min(hours, 48) * 3600_000;
}

export function totalHolooBacklog(health: HolooAutoSyncHealth): number {
  const pending = health.pending;
  return (
    Number(pending.invoices || 0) +
    Number(pending.trackers || 0) +
    Number(pending.invoiceReturns || 0) +
    Number(pending.trackerReturns || 0)
  );
}

export type HolooBacklogAlertResult = {
  total: number;
  threshold: number;
  alerted: boolean;
  reason?: 'below_threshold' | 'disabled' | 'quiet_period' | 'auto_sync_disabled';
};

/**
 * Alerts when the backlog crosses the threshold. Stays quiet for a few hours
 * afterwards unless the backlog grows further — a stuck backlog should not
 * repeat the same number every sweep, but a worsening one should say so.
 */
export function reportHolooBacklog(health: HolooAutoSyncHealth): HolooBacklogAlertResult {
  const threshold = holooBacklogThreshold();
  const total = totalHolooBacklog(health);

  if (!holooBacklogAlertsEnabled()) return { total, threshold, alerted: false, reason: 'disabled' };
  // With auto-sync off, a backlog is the expected state, not an incident.
  if (!health.enabled) {
    return { total, threshold, alerted: false, reason: 'auto_sync_disabled' };
  }
  if (total < threshold) return { total, threshold, alerted: false, reason: 'below_threshold' };

  const now = Date.now();
  const lastAt = state.__holooBacklogAlertAt ?? 0;
  const lastLevel = state.__holooBacklogAlertLevel ?? 0;
  const worsened = total > lastLevel;
  if (!worsened && now - lastAt < quietMs()) {
    return { total, threshold, alerted: false, reason: 'quiet_period' };
  }

  state.__holooBacklogAlertAt = now;
  state.__holooBacklogAlertLevel = total;

  logErrorLater({
    level: 'warning',
    category: 'holoo',
    source: 'holoo.backlog-alert',
    message: 'holoo_backlog_over_threshold',
    metadata: { total, threshold, pending: health.pending, lastRunAt: health.lastRunAt },
  });

  notifyAdminInventoryAlertLater({
    title: 'عقب‌ماندگی ثبت اسناد در هلو',
    dedupeKey: `holoo-backlog:${total}:${Math.floor(now / quietMs())}`,
    payloadSummary: `total=${total} threshold=${threshold}`,
    lines: [
      `اسناد بدون نشان ثبت هلو: ${total.toLocaleString('fa-IR')}`,
      `آستانه هشدار: ${threshold.toLocaleString('fa-IR')}`,
      '',
      `فروش سایت: ${Number(health.pending.invoices || 0).toLocaleString('fa-IR')}`,
      `مارکت‌پلیس: ${Number(health.pending.trackers || 0).toLocaleString('fa-IR')}`,
      `برگشتی سایت: ${Number(health.pending.invoiceReturns || 0).toLocaleString('fa-IR')}`,
      `برگشتی مارکت‌پلیس: ${Number(health.pending.trackerReturns || 0).toLocaleString('fa-IR')}`,
      '',
      'بررسی: پنل هلو → تب فاکتورهای فروشگاه',
    ],
  });

  return { total, threshold, alerted: true };
}
