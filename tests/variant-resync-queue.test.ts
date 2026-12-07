import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  enqueue: vi.fn(),
  find: vi.fn(),
  update: vi.fn(),
  enabled: vi.fn(),
  inventorySyncEnabled: vi.fn(),
  sync: vi.fn(),
}));
vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn() }));
vi.mock('@/lib/auth', () => ({ requirePermission: vi.fn() }));
vi.mock('@/business/model-access/catalog/Product', () => ({
  default: { find: mocks.find, updateOne: mocks.update },
}));
vi.mock('@/services/sync/service-stock', () => ({
  syncLinkedVariantToServices: mocks.sync,
  canRunMarketplaceInventorySync: mocks.inventorySyncEnabled,
}));
vi.mock('@/services/sync/worker-control-client', () => ({
  standaloneSyncWorkerEnabled: mocks.enabled,
  enqueueStandaloneJob: mocks.enqueue,
}));
import { POST } from '@/app/api/admin/catalog/variants/resync/route';

describe('manual inventory retry queue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.enabled.mockReturnValue(true);
    mocks.inventorySyncEnabled.mockResolvedValue(true);
    mocks.find.mockReturnValue({
      lean: async () => [
        {
          variants: [
            {
              _id: 'variant-1',
              barcode: 'sku-1',
              inventory: { baseQuantity: 2, quantity: 2 },
            },
          ],
        },
      ],
    });
    mocks.enqueue.mockResolvedValue({ data: { _id: 'job-1' } });
  });
  const request = (ids = ['variant-1']) =>
    new NextRequest('http://localhost/api/admin/catalog/variants/resync', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });

  it('enqueues a new job on another manual attempt with unchanged stock', async () => {
    const first = await POST(request());
    await POST(request());
    expect(first.status).toBe(202);
    expect(mocks.enqueue).toHaveBeenCalledTimes(2);
    expect(mocks.enqueue.mock.calls[0][2]).not.toBe(mocks.enqueue.mock.calls[1][2]);
    expect(mocks.enqueue.mock.calls[0][1]).toMatchObject({
      variantId: 'variant-1',
      force: true,
      source: 'manual-variant-resync',
      manualSnapp: true,
    });
    expect(await first.json()).toMatchObject({ succeeded: 0, pending: 1, queued: true });
  });

  it('rejects manual resync while the global inventory sync control is disabled', async () => {
    mocks.inventorySyncEnabled.mockResolvedValue(false);
    const response = await POST(request());
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: 'INVENTORY_SYNC_DISABLED',
    });
    expect(mocks.enqueue).not.toHaveBeenCalled();
    expect(mocks.sync).not.toHaveBeenCalled();
  });

  it('enqueues a selected variant only once per request', async () => {
    await POST(request(['variant-1', 'variant-1']));
    expect(mocks.enqueue).toHaveBeenCalledTimes(1);
  });

  it('does not claim delivery when no marketplace target was attempted', async () => {
    mocks.enabled.mockReturnValue(false);
    mocks.sync.mockResolvedValue({ attempted: 0, succeeded: 0, failed: 0, errors: [] });
    const response = await POST(request());
    expect(await response.json()).toMatchObject({ succeeded: 0, results: [{ ok: false }] });
  });

  it('does not overwrite inventory from a stale snapshot while enqueueing', async () => {
    mocks.find.mockReturnValue({
      lean: async () => [
        {
          variants: [
            {
              _id: 'variant-1',
              inventory: { baseQuantity: 5, quantity: 99 },
            },
          ],
        },
      ],
    });
    expect((await POST(request())).status).toBe(202);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.enqueue.mock.calls[0][1]).toMatchObject({
      variantId: 'variant-1',
      force: true,
      source: 'manual-variant-resync',
      manualSnapp: true,
      expectedInventorySnapshot: { baseQuantity: 5, quantity: 99 },
    });
  });

  it('does not send a stale repaired quantity after concurrent inventory changes', async () => {
    mocks.enabled.mockReturnValue(false);
    const inventory = { baseQuantity: 5, quantity: 99 };
    mocks.find.mockReturnValue({
      lean: async () => [{ variants: [{ _id: 'variant-1', inventory }] }],
    });
    mocks.update.mockReturnValue({ exec: async () => ({ matchedCount: 0 }) });
    const response = await POST(request());
    expect(await response.json()).toMatchObject({ succeeded: 0, results: [{ ok: false }] });
    expect(mocks.update.mock.calls[0][0]).toEqual({
      variants: { $elemMatch: { _id: 'variant-1', inventory } },
    });
    expect(mocks.sync).not.toHaveBeenCalled();
  });
});
