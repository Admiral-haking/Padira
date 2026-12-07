import { beforeEach, describe, expect, it, vi } from 'vitest';

const { axiosRequest } = vi.hoisted(() => ({ axiosRequest: vi.fn() }));
vi.mock('@/utils/axios-request', () => ({ axiosRequest }));

import {
  requestInventorySync,
  requestInventorySyncBatched,
  retryInventorySyncJob,
  runInventorySyncQueue,
  updateInventorySyncControl,
} from '@/views/admin/inventory-comparison/inventory-comparison-api';

describe('inventory comparison API service', () => {
  beforeEach(() => axiosRequest.mockReset());

  it('sends selected variants to the inventory sync endpoint', async () => {
    const response = { ok: true };
    axiosRequest.mockResolvedValue(response);
    await expect(requestInventorySync(['v1', 'v2'])).resolves.toBe(response);
    expect(axiosRequest).toHaveBeenCalledWith(
      '/api/admin/inventory-comparison',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ variantIds: ['v1', 'v2'] }),
      }),
    );
  });

  it('keeps queue operations and control updates explicit', async () => {
    axiosRequest.mockResolvedValue({ ok: true });
    await runInventorySyncQueue();
    await retryInventorySyncJob('job-1');
    await updateInventorySyncControl(false);
    expect(axiosRequest.mock.calls).toEqual([
      ['/api/admin/sync-jobs', expect.objectContaining({ method: 'POST', credentials: 'include' })],
      [
        '/api/admin/sync-jobs',
        expect.objectContaining({ body: JSON.stringify({ jobId: 'job-1' }) }),
      ],
      [
        '/api/admin/inventory-sync-control',
        expect.objectContaining({ body: JSON.stringify({ inventorySyncEnabled: false }) }),
      ],
    ]);
  });

  it('sends every selected variant through bounded batches', async () => {
    const ids = Array.from({ length: 203 }, (_, index) => `v-${index}`);
    axiosRequest.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (!init) {
        return new Response(JSON.stringify({ ok: true, results: [] }), { status: 200 });
      }
      const body = JSON.parse(String(init.body));
      return new Response(
        JSON.stringify({
          ok: true,
          requested: body.variantIds.length,
          accepted: body.variantIds.length,
          processed: body.variantIds.length,
          synced: body.variantIds.length,
          partial: 0,
          failed: 0,
          skipped: 0,
          serviceRequests: body.variantIds.length,
          serviceSucceeded: body.variantIds.length,
          serviceFailed: 0,
          errors: [],
          results: body.variantIds.map((variantId: string) => ({
            variantId,
            barcode: variantId,
            status: 'success',
            attempted: 1,
            succeeded: 1,
            failed: 0,
            errors: [],
          })),
        }),
        { status: 200 },
      );
    });

    const response = await requestInventorySyncBatched(ids);
    const payload = await response.json();

    expect(response.ok).toBe(true);
    expect(payload.requested).toBe(203);
    expect(payload.processed).toBe(203);
    expect(payload.results).toHaveLength(203);
    expect(axiosRequest).toHaveBeenCalledTimes(3);
    expect(
      axiosRequest.mock.calls.map((call) => JSON.parse(call[1].body).variantIds.length),
    ).toEqual([100, 100, 3]);
  });
});
