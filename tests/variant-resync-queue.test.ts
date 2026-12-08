import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { padiraCatalogSyncMessage } from '@/config/padira';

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
  const request = (ids = ['variant-1']) =>
    new NextRequest('http://localhost/api/admin/catalog/variants/resync', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks manual resync before it can reach the worker or marketplace adapters', async () => {
    const response = await POST(request());
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: padiraCatalogSyncMessage() });
    expect(mocks.enqueue).not.toHaveBeenCalled();
    expect(mocks.sync).not.toHaveBeenCalled();
  });
});
