import { SyncJobModel } from '@/models/sync/job';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';

/**
 * A single failed sync job is normal (a marketplace times out, a token expires
 * for one call). A *streak* of failures on the same job type means the channel
 * is actually down and stock is drifting silently — that is what deserves an
 * admin alert, so this counts backwards over the terminal runs of one job type.
 */

const DEFAULT_THRESHOLD = 3;
/** How many recent terminal runs to scan; the streak can never be longer. */
const SCAN_LIMIT = 20;

const JOB_TYPE_LABELS: Record<string, string> = {
  'orders-from-services': 'دریافت سفارش‌ها',
  'stock-from-services': 'خواندن موجودی سرویس‌ها',
  'stock-to-services': 'ارسال موجودی به سرویس‌ها',
  'basalaam-bulk-republish': 'انتشار گروهی باسلام',
  'basalaam-bulk-archive': 'بایگانی گروهی باسلام',
};

export function syncFailureAlertThreshold(): number {
  const parsed = Number(process.env.SYNC_FAILURE_ALERT_THRESHOLD);
  if (!Number.isFinite(parsed) || parsed < 2) return DEFAULT_THRESHOLD;
  return Math.min(Math.floor(parsed), 20);
}

export function syncFailureAlertsEnabled(): boolean {
  return process.env.SYNC_FAILURE_ALERT_ENABLED !== 'false';
}

/**
 * Consecutive failures at the head of this job type's history. Queued/running
 * jobs are ignored: a retry that has not finished yet says nothing about
 * whether the channel recovered.
 */
export async function countConsecutiveSyncFailures(type: string): Promise<number> {
  const recent = await SyncJobModel.find(
    { type, status: { $in: ['succeeded', 'failed'] } },
    { status: 1, finishedAt: 1, createdAt: 1 },
  )
    .sort({ finishedAt: -1, createdAt: -1 })
    .limit(SCAN_LIMIT)
    .lean()
    .exec();

  let streak = 0;
  for (const job of recent) {
    if (job.status !== 'failed') break;
    streak += 1;
  }
  return streak;
}

export type SyncFailureAlertResult = {
  streak: number;
  alerted: boolean;
};

/**
 * Called after a sync job exhausts its retries. Alerts once the streak reaches
 * the threshold, then again on every further failure — a channel that stays
 * broken should keep nagging, and the Bale dedupe key carries the streak so
 * each escalation is a distinct message.
 */
export async function reportSyncJobFailure(input: {
  type: string;
  jobId: string;
  lastError?: string;
}): Promise<SyncFailureAlertResult> {
  if (!syncFailureAlertsEnabled()) return { streak: 0, alerted: false };

  const threshold = syncFailureAlertThreshold();
  const streak = await countConsecutiveSyncFailures(input.type);
  if (streak < threshold) return { streak, alerted: false };

  const label = JOB_TYPE_LABELS[input.type] ?? input.type;
  logErrorLater({
    level: 'error',
    category: 'sync',
    source: 'sync.queue.failure-streak',
    message: 'sync_job_failure_streak',
    metadata: {
      type: input.type,
      jobId: input.jobId,
      streak,
      threshold,
      lastError: input.lastError,
    },
  });

  notifyAdminInventoryAlertLater({
    title: `خطای پیاپی در همگام‌سازی: ${label}`,
    dedupeKey: `sync-failure-streak:${input.type}:${streak}`,
    payloadSummary: `type=${input.type} streak=${streak}`,
    lines: [
      `این job ${streak.toLocaleString('fa-IR')} بار پشت سر هم ناموفق بوده است.`,
      `آستانه هشدار: ${threshold.toLocaleString('fa-IR')} بار`,
      input.lastError ? `آخرین خطا: ${input.lastError.slice(0, 300)}` : '',
      '',
      'تا وقتی این خطا برطرف نشود موجودی این کانال با سایت هماهنگ نمی‌ماند.',
      'بررسی: /admin/marketplace-health',
    ].filter(Boolean),
  });

  return { streak, alerted: true };
}
