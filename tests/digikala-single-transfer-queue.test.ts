import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/utils/axios-request', () => ({ axiosRequest: request }));

describe('single Digikala transfer flow', () => {
  beforeEach(() => request.mockReset());

  it('uses the durable parent-operation route for single submit and operation polling', () => {
    const source = readFileSync(
      resolve(
        'src/views/admin/digikala/components/become-seller-dialog.become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(source).toContain("'/api/digikala/transfer-operations'");
    expect(source).toContain('waitForDigikalaTransferOperation(operationId');
    expect(source).toContain('safeToRetry: transfer.safeToRetry');
    const transferClient = readFileSync(
      resolve('src/services/digikala/transfer-client.ts'),
      'utf8',
    );
    expect(transferClient).toContain('/api/digikala/transfer-operations?id=');
    expect(transferClient).toContain("stage: 'reading_back'");
    const route = readFileSync(
      resolve('src/app/api/digikala/transfer-operations/route.ts'),
      'utf8',
    );
    expect(route).toContain("code: 'TRANSFER_SITE_URL_MISSING'");
    expect(route).toContain("code: 'TRANSFER_INPUT_REQUIRED'");
  });

  it('uses the shared resilient poller for bulk parent operations', () => {
    const source = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(source).toContain('waitForDigikalaTransferOperation(jobId');
    expect(source).not.toContain('for (let attempt = 0; attempt < 180; attempt += 1)');
    expect(source).toContain('async function reconcileJob(jobId: string)');
    expect(source).toContain("polled.status === 'pending_reconciliation'");
    expect(source).toContain('pendingConfirmation,');
    expect(source).toContain('/api/digikala/transfer-operations');
    expect(source).not.toContain('executionMode');
    const view = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-view.tsx',
      ),
      'utf8',
    );
    expect(view).toContain('بررسی مجدد');
  });

  it('does not mark a partially verified single transfer as successful', () => {
    const source = readFileSync(
      resolve(
        'src/views/admin/digikala/components/become-seller-dialog.become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(source).toContain('ok: okCount === vr.length && vr.length > 0');
  });

  it('keeps polling after a transient proxy error instead of converting it to a transfer failure', async () => {
    request
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'gateway timeout' }), { status: 504 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            job: {
              status: 'succeeded',
              result: { variantResults: [{ readback: { verified: true } }] },
            },
          }),
          { status: 200 },
        ),
      );

    const { waitForDigikalaTransferJob } = await import('@/services/digikala/transfer-client');
    await expect(
      waitForDigikalaTransferJob('job-1', { attempts: 2, intervalMs: 0 }),
    ).resolves.toMatchObject({
      status: 'succeeded',
      pendingConfirmation: false,
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('parks a thrown poll timeout as pending confirmation instead of failing the transfer', async () => {
    request
      .mockRejectedValueOnce(new Error('timeout of 30000ms exceeded'))
      .mockRejectedValueOnce(new Error('read ECONNRESET'))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            job: { status: 'pending', result: {} },
          }),
          { status: 200 },
        ),
      );

    const { waitForDigikalaTransferJob } = await import('@/services/digikala/transfer-client');
    await expect(
      waitForDigikalaTransferJob('job-transport-timeout', { attempts: 3, intervalMs: 0 }),
    ).resolves.toMatchObject({
      status: 'pending_reconciliation',
      pendingConfirmation: true,
      jobId: 'job-transport-timeout',
    });
  });

  it('still fails fast on a definitive polling response', async () => {
    request.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'forbidden' }), { status: 403 }),
    );
    const { waitForDigikalaTransferJob } = await import('@/services/digikala/transfer-client');
    await expect(
      waitForDigikalaTransferJob('job-2', { attempts: 3, intervalMs: 0 }),
    ).rejects.toThrow('forbidden');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('reports queued and running progress before the transfer reaches a terminal state', async () => {
    request
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            job: {
              status: 'queued',
              progress: { total: 2, completed: 0, succeeded: 0, failed: 0 },
              result: {},
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            job: {
              status: 'running',
              progress: { total: 2, completed: 1, succeeded: 1, failed: 0 },
              result: {},
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            job: {
              status: 'succeeded',
              progress: { total: 2, completed: 2, succeeded: 2, failed: 0 },
              result: { variantResults: [{ readback: { verified: true } }] },
            },
          }),
          { status: 200 },
        ),
      );
    const updates: Array<{ status: string; completed?: number }> = [];
    const { waitForDigikalaTransferJob } = await import('@/services/digikala/transfer-client');
    await expect(
      waitForDigikalaTransferJob('job-progress', {
        attempts: 3,
        intervalMs: 0,
        onUpdate: (update) =>
          updates.push({ status: update.status, completed: update.progress?.completed }),
      }),
    ).resolves.toMatchObject({ status: 'succeeded' });
    expect(updates).toEqual([
      { status: 'queued', completed: 0 },
      { status: 'running', completed: 1 },
      { status: 'succeeded', completed: 2 },
    ]);
  });

  it('polls multiple transfer jobs through the batch status endpoint', async () => {
    request.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          jobs: [
            { _id: 'job-a', status: 'running', progress: { total: 1, completed: 0 } },
            { _id: 'job-b', status: 'succeeded', result: { variantResults: [] } },
          ],
        }),
        { status: 200 },
      ),
    );
    const { waitForDigikalaTransferJobs } = await import('@/services/digikala/transfer-client');
    const updates: string[] = [];
    const result = await waitForDigikalaTransferJobs(['job-a', 'job-b'], {
      attempts: 1,
      intervalMs: 0,
      onUpdate: (update) => updates.push(update.jobId),
    });
    expect(request).toHaveBeenCalledWith(
      '/api/digikala/transfer-jobs?ids=job-a%2Cjob-b',
      expect.anything(),
    );
    expect(updates).toEqual(['job-a', 'job-b']);
    expect(result.get('job-a')).toMatchObject({ status: 'pending_reconciliation' });
    expect(result.get('job-b')).toMatchObject({ status: 'succeeded' });
  });
});
