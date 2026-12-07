import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  record: vi.fn(),
  getBackground: vi.fn(),
  update: vi.fn(),
  enqueue: vi.fn(),
}));

vi.mock('@/services/sync/background-request-service', () => ({
  recordBackgroundRequest: mocks.record,
  getBackgroundRequest: mocks.getBackground,
  updateBackgroundRequestSnapshot: mocks.update,
}));
vi.mock('@/services/sync/worker-control-client', () => ({
  standaloneSyncWorkerEnabled: () => true,
  enqueueStandaloneJob: mocks.enqueue,
  getStandaloneSyncJob: vi.fn(),
  prioritizeStandaloneSyncJob: vi.fn(),
}));

import { createDigikalaTransferOperation } from '@/services/digikala/transfer-operation';

describe('Digikala parent operation enqueue recovery', () => {
  beforeEach(() => {
    void vi.clearAllMocks();
  });

  it('resumes only the missing deterministic chunk after an interrupted enqueue', async () => {
    const variants = ['A-1', 'A-2', 'A-3'].map((supplier_code, index) => ({
      product_variant_id: index + 1,
      supplier_code,
      price: 100,
      stock: 1,
      active: true,
    }));
    const preflight = {
      checkedAt: new Date().toISOString(),
      canSell: true,
      variantTheme: 'colored',
      sizeGuide: { required: false, fields: [] },
    };
    mocks.record.mockResolvedValue({ inserted: false, id: 'parent-1' });
    mocks.getBackground.mockResolvedValue({
      kind: 'digikala-transfer-operation',
      result: {
        operationId: 'parent-1',
        fingerprint: 'fingerprint',
        sourceVendorId: 'source',
        targetVendorId: 'target',
        productId: '42',
        status: 'ready',
        stage: 'waiting_for_worker',
        preflight,
        issues: [],
        enqueueComplete: false,
        children: [
          { jobId: 'child-0', chunkIndex: 0, variantKeys: ['A-1', 'A-2'], status: 'queued' },
        ],
      },
    });
    mocks.enqueue.mockResolvedValue({ data: { _id: 'child-1', status: 'queued' } });

    const operation = await createDigikalaTransferOperation({
      siteBaseUrl: 'https://example.test',
      sourceVendorId: 'source',
      targetVendorId: 'target',
      productId: '42',
      variants,
      preflight,
    });

    expect(mocks.enqueue).toHaveBeenCalledTimes(1);
    expect(mocks.enqueue.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({ variants: [variants[2]] }),
    );
    expect(mocks.enqueue.mock.calls[0]?.[2]).toBe('digikala-transfer-operation:parent-1:chunk:1');
    expect(operation).toMatchObject({
      enqueueComplete: true,
      children: [{ chunkIndex: 0 }, { chunkIndex: 1 }],
    });
  });
});
