import {
  getSyncTypeLabel,
  numberFormatter,
  type SyncJobsResponse,
} from '../marketplace-health-helpers';

export type SyncQueueAlert = {
  severity: 'warning' | 'error';
  text: string;
};

/** Matches the server-side alert threshold in `sync-failure-alert.ts`. */
const FAILURE_STREAK_THRESHOLD = 3;

/**
 * Consecutive failures per job type, newest first. A channel that fails once is
 * noise; the same channel failing three runs in a row means its stock has been
 * drifting from the site since the first failure.
 */
export function getFailureStreaks(
  jobs: SyncJobsResponse['data']['jobs'],
): Array<{ type: SyncJobsResponse['data']['jobs'][number]['type']; streak: number }> {
  const streaks = new Map<string, { streak: number; broken: boolean }>();
  for (const job of jobs) {
    if (
      !['succeeded', 'partial', 'pending_reconciliation', 'timeout_unknown', 'failed'].includes(
        job.status,
      )
    )
      continue;
    const current = streaks.get(job.type) ?? { streak: 0, broken: false };
    if (current.broken) continue;
    if (
      job.status === 'failed' ||
      job.status === 'partial' ||
      job.status === 'pending_reconciliation' ||
      job.status === 'timeout_unknown'
    )
      current.streak += 1;
    else current.broken = true;
    streaks.set(job.type, current);
  }
  return Array.from(streaks.entries())
    .filter(([, value]) => value.streak >= FAILURE_STREAK_THRESHOLD)
    .map(([type, value]) => ({
      type: type as SyncJobsResponse['data']['jobs'][number]['type'],
      streak: value.streak,
    }));
}

export function getSyncQueueAlerts(data?: SyncJobsResponse['data']): SyncQueueAlert[] {
  const jobs = data?.jobs ?? [];
  const counts = data?.counts ?? {};
  const alerts: SyncQueueAlert[] = [];

  for (const { type, streak } of getFailureStreaks(jobs)) {
    alerts.push({
      severity: 'error',
      text: `«${getSyncTypeLabel(type)}» ${numberFormatter.format(streak)} بار پشت سر هم ناموفق بوده — موجودی این مسیر با سایت هماهنگ نیست`,
    });
  }

  if (Number(counts.queued ?? 0) > 6) {
    alerts.push({
      severity: 'warning',
      text: `صف شلوغ است: ${numberFormatter.format(Number(counts.queued))} job در انتظار`,
    });
  }

  const nonSuccessful =
    Number(counts.failed ?? 0) +
    Number(counts.partial ?? 0) +
    Number(counts.pending_reconciliation ?? 0) +
    Number(counts.timeout_unknown ?? 0);
  if (nonSuccessful > 0) {
    alerts.push({
      severity: 'error',
      text: `${numberFormatter.format(nonSuccessful)} job ناموفق یا نیازمند تطبیق — نیازمند بررسی`,
    });
  }

  const longRunning = jobs.find(
    (job) =>
      job.status === 'running' &&
      job.startedAt &&
      Date.now() - new Date(job.startedAt).getTime() > 12 * 60_000,
  );
  if (longRunning) {
    alerts.push({
      severity: 'warning',
      text: `«${getSyncTypeLabel(longRunning.type)}» بیش از ۱۲ دقیقه در حال اجراست`,
    });
  }

  const highErrorJob = jobs.find((job) => {
    const pushed = job.result?.pushed;
    const attempted = Number(pushed?.attempted ?? 0);
    const failed = Number(pushed?.failed ?? 0);
    return attempted >= 10 && failed / attempted > 0.3;
  });

  if (highErrorJob) {
    const pushed = highErrorJob.result?.pushed;
    alerts.push({
      severity: 'warning',
      text: `نرخ خطای ارسال «${getSyncTypeLabel(highErrorJob.type)}» بالاست: ${numberFormatter.format(Number(pushed?.failed ?? 0))}/${numberFormatter.format(Number(pushed?.attempted ?? 0))}`,
    });
  }

  return alerts;
}
