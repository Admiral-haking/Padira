import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.hoisted(() => vi.fn());
const getBackgroundRequest = vi.hoisted(() => vi.fn());

vi.mock('@/utils/axios-request', () => ({ axiosRequest: request }));
vi.mock('@/services/sync/background-request-service', () => ({
  cancelBackgroundRequest: vi.fn(),
  getBackgroundRequest,
  listBackgroundRequests: vi.fn(),
}));

describe('Digikala transfer legacy worker recovery', () => {
  const previousEnabled = process.env.STANDALONE_SYNC_WORKER_ENABLED;
  const previousKey = process.env.SYNC_WORKER_CONTROL_API_KEY;

  beforeEach(() => {
    process.env.STANDALONE_SYNC_WORKER_ENABLED = 'true';
    process.env.SYNC_WORKER_CONTROL_API_KEY = 'test-worker-key';
    request.mockReset();
    getBackgroundRequest.mockReset();
  });

  afterEach(() => {
    if (previousEnabled === undefined) delete process.env.STANDALONE_SYNC_WORKER_ENABLED;
    else process.env.STANDALONE_SYNC_WORKER_ENABLED = previousEnabled;
    if (previousKey === undefined) delete process.env.SYNC_WORKER_CONTROL_API_KEY;
    else process.env.SYNC_WORKER_CONTROL_API_KEY = previousKey;
  });

  it('falls back to the durable site request when worker does not know an old child job', async () => {
    request.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'job_not_found' }), { status: 404 }),
    );
    getBackgroundRequest.mockResolvedValueOnce({
      _id: 'legacy-child',
      kind: 'digikala-transfer-chunk',
      status: 'failed',
      executor: 'site-request',
      attempts: 3,
      lastError: 'job_aborted',
      result: { variantResults: [] },
      updatedAt: new Date(Date.now() - 20 * 60 * 1_000),
      completedAt: new Date(Date.now() - 19 * 60 * 1_000),
    });

    const { getStandaloneSyncJob } = await import('@/services/sync/worker-control-client');
    await expect(getStandaloneSyncJob('legacy-child')).resolves.toMatchObject({
      _id: 'legacy-child',
      type: 'digikala-transfer-chunk',
      status: 'pending_reconciliation',
      lastError: 'job_aborted',
    });
    expect(getBackgroundRequest).toHaveBeenCalledWith('legacy-child');
  });

  it('parks a stale legacy active child instead of showing it as running forever', async () => {
    request.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'job_not_found' }), { status: 404 }),
    );
    getBackgroundRequest.mockResolvedValueOnce({
      _id: 'stale-child',
      kind: 'digikala-transfer-chunk',
      status: 'running',
      executor: 'site-request',
      attempts: 2,
      lastError: null,
      result: { variantResults: [] },
      updatedAt: new Date(Date.now() - 20 * 60 * 1_000),
      completedAt: null,
    });

    const { getStandaloneSyncJob } = await import('@/services/sync/worker-control-client');
    await expect(getStandaloneSyncJob('stale-child')).resolves.toMatchObject({
      status: 'pending_reconciliation',
      lastError: 'legacy_transfer_job_stale',
    });
  });
});
