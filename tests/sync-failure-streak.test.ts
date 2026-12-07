import { describe, expect, it, vi, beforeEach } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { getFailureStreaks } from '@/views/admin/marketplace-health/components/sync-queue-alerts';
import type { SyncJobItem } from '@/views/admin/marketplace-health/marketplace-health-helpers';

const findMock = vi.fn();
const notifyAdminMock = vi.fn();
const logErrorLaterMock = vi.fn();

vi.mock('@/models/sync/job', () => ({
  SyncJobModel: { find: findMock },
}));

vi.mock('@/observability/error-log', () => ({
  logErrorLater: logErrorLaterMock,
}));

vi.mock('@/services/notifications/admin-inventory-alert', () => ({
  notifyAdminInventoryAlertLater: notifyAdminMock,
}));

const { countConsecutiveSyncFailures, reportSyncJobFailure } =
  await import('@/services/sync/sync-failure-alert');
const root = process.cwd();

function findResult(rows: unknown[]) {
  return {
    sort: vi.fn().mockReturnValue({
      limit: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }),
      }),
    }),
  };
}

function job(status: 'succeeded' | 'failed') {
  return { status, finishedAt: new Date() };
}

function uiJob(type: SyncJobItem['type'], status: SyncJobItem['status']): SyncJobItem {
  return {
    id: Math.random().toString(36).slice(2),
    type,
    status,
    attempts: 3,
    maxAttempts: 3,
    runAfter: null,
    startedAt: null,
    finishedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('sync failure streak alerting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.SYNC_FAILURE_ALERT_THRESHOLD;
    delete process.env.SYNC_FAILURE_ALERT_ENABLED;
  });

  it('counts only the unbroken run of failures at the head of the history', async () => {
    findMock.mockReturnValue(
      findResult([job('failed'), job('failed'), job('succeeded'), job('failed')]),
    );

    await expect(countConsecutiveSyncFailures('stock-to-services')).resolves.toBe(2);
  });

  it('stays quiet below the threshold', async () => {
    findMock.mockReturnValue(findResult([job('failed'), job('succeeded')]));

    const result = await reportSyncJobFailure({ type: 'stock-to-services', jobId: 'j1' });

    expect(result).toEqual({ streak: 1, alerted: false });
    expect(notifyAdminMock).not.toHaveBeenCalled();
  });

  it('alerts once the streak reaches the threshold', async () => {
    findMock.mockReturnValue(findResult([job('failed'), job('failed'), job('failed')]));

    const result = await reportSyncJobFailure({
      type: 'stock-to-services',
      jobId: 'j2',
      lastError: 'ETIMEDOUT',
    });

    expect(result).toEqual({ streak: 3, alerted: true });
    expect(notifyAdminMock).toHaveBeenCalledTimes(1);
    const payload = notifyAdminMock.mock.calls[0][0];
    expect(payload.dedupeKey).toBe('sync-failure-streak:stock-to-services:3');
    expect(payload.lines.join(' ')).toContain('ETIMEDOUT');
  });

  it('can be switched off entirely', async () => {
    process.env.SYNC_FAILURE_ALERT_ENABLED = 'false';
    findMock.mockReturnValue(findResult([job('failed'), job('failed'), job('failed')]));

    const result = await reportSyncJobFailure({ type: 'stock-to-services', jobId: 'j3' });

    expect(result.alerted).toBe(false);
    expect(findMock).not.toHaveBeenCalled();
  });
});

describe('sync queue failure streak badge', () => {
  it('reports a streak per job type and ignores types that recovered', () => {
    const streaks = getFailureStreaks([
      uiJob('stock-to-services', 'failed'),
      uiJob('stock-to-services', 'failed'),
      uiJob('orders-from-services', 'succeeded'),
      uiJob('stock-to-services', 'failed'),
      uiJob('orders-from-services', 'failed'),
      uiJob('orders-from-services', 'failed'),
      uiJob('orders-from-services', 'failed'),
    ]);

    expect(streaks).toEqual([{ type: 'stock-to-services', streak: 3 }]);
  });

  it('ignores queued and running jobs so an in-flight retry never breaks a streak', () => {
    const streaks = getFailureStreaks([
      uiJob('stock-from-services', 'running'),
      uiJob('stock-from-services', 'failed'),
      uiJob('stock-from-services', 'queued'),
      uiJob('stock-from-services', 'failed'),
      uiJob('stock-from-services', 'failed'),
    ]);

    expect(streaks).toEqual([{ type: 'stock-from-services', streak: 3 }]);
  });
});

describe('stale sync-job abandonment alerts', () => {
  it('keeps the queue in the worker, where the interruption cap now lives', async () => {
    // The Next.js queue this test used to read was removed in favour of the
    // standalone worker. The cap and the alert it fires are covered by the
    // worker's own suite (sync-worker/src/job-interruptions.test.ts); what this
    // repo still has to guarantee is that no second queue can appear here and
    // quietly diverge from it.
    await expect(readFile(path.join(root, 'src/sync/queue.ts'), 'utf8')).rejects.toThrow();
    const jobsRoute = await readFile(
      path.join(root, 'src/app/api/admin/sync-jobs/route.ts'),
      'utf8',
    );
    expect(jobsRoute).toContain('getStandaloneSyncJobs');
  });

  it('surfaces abandoned jobs as a worker interruption problem in the admin sync queue UI', async () => {
    const helpers = await readFile(
      path.join(root, 'src/views/admin/marketplace-health/marketplace-health-helpers.ts'),
      'utf8',
    );
    const card = await readFile(
      path.join(root, 'src/views/admin/marketplace-health/components/SyncJobCard.tsx'),
      'utf8',
    );

    expect(helpers).toContain("| 'basalaam-bulk-republish'");
    expect(helpers).toContain(
      "if (type === 'basalaam-bulk-republish') return 'انتشار گروهی باسلام';",
    );
    expect(card).toContain(
      "const abandoned = error === 'sync_job_abandoned_after_repeated_interruptions';",
    );
    expect(card).toContain('این job بارها وسط اجرا قطع شده');
    expect(card).toContain('وضعیت worker/deploy را بررسی کنید');
  });

  it('keeps retry visible for every actionable terminal outcome', async () => {
    const card = await readFile(
      path.join(root, 'src/views/admin/marketplace-health/components/SyncJobCard.tsx'),
      'utf8',
    );
    expect(card).toContain("['failed', 'partial', 'pending_reconciliation'].includes(job.status)");
    expect(card).toContain("job.status === 'pending_reconciliation' ? 'بررسی و تطبیق مجدد'");
  });
});
