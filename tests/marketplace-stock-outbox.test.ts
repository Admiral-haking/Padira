import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const variantId = new Types.ObjectId('507f1f77bcf86cd799439011');
const bslVariantUpdate = vi.fn();

let job: any;
let syncLinkedVariantToServicesRef:
  | ((
      variantId: unknown,
      barcode: string | undefined,
      payload: { stock: number },
      options?: { force?: boolean },
    ) => Promise<any>)
  | undefined;
let freezeStuckStockDecreasesRef:
  | ((
      stuck: Array<{
        variantId: string;
        barcode?: string;
        target: number;
        lastApplied?: number;
        attemptCount: number;
        errors: string[];
      }>,
    ) => Promise<any>)
  | undefined;

function query<T>(value: T) {
  return {
    lean: () => ({ exec: async () => value }),
    exec: async () => value,
  };
}

const stockJobModel = {
  collection: { createIndex: vi.fn().mockResolvedValue(undefined) },
  find: vi.fn(() => ({
    sort: () => ({
      limit: () => ({ lean: () => ({ exec: async () => [] }) }),
    }),
  })),
  updateMany: vi.fn(() => ({ exec: async () => ({ modifiedCount: 0 }) })),
  findOneAndUpdate: vi.fn((filter: any, update: any) => {
    if (update.$inc?.version) {
      job = {
        ...(job ?? { _id: new Types.ObjectId('507f1f77bcf86cd799439099'), attemptCount: 0 }),
        variantId: filter.variantId,
        version: Number(job?.version ?? 0) + 1,
        ...update.$set,
      };
      return query(job);
    }

    const canAcquire =
      job &&
      String(job.variantId) === String(filter.variantId) &&
      ['pending', 'failed'].includes(job.status);
    if (!canAcquire) return query(null);
    job = {
      ...job,
      status: update.$set.status,
      lockedUntil: update.$set.lockedUntil,
      lastAttemptAt: update.$set.lastAttemptAt,
      attemptCount: Number(job.attemptCount ?? 0) + Number(update.$inc?.attemptCount ?? 0),
    };
    return query(job);
  }),
  findOne: vi.fn(() => query(job)),
  updateOne: vi.fn((filter: any, update: any) => {
    if (filter.variantId && filter.$or) {
      const lockedUntil = job?.lockedUntil ? new Date(job.lockedUntil).getTime() : 0;
      const stillProcessing = job?.status === 'processing' && lockedUntil > Date.now();
      if (stillProcessing) return { exec: async () => ({ modifiedCount: 0 }) };
    }
    job = {
      ...job,
      ...(update.$set ?? {}),
    };
    if (update.$unset?.lockedUntil !== undefined) {
      delete job.lockedUntil;
    }
    return { exec: async () => ({ modifiedCount: 1 }) };
  }),
};
const productModel = {
  findOne: vi.fn(),
  aggregate: vi.fn(),
  updateOne: vi.fn(),
};

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/inventory/MarketplaceStockPushJob', () => ({
  default: stockJobModel,
  ensureMarketplaceStockPushJobIndexes: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/models/basalaam/variants', () => ({
  default: {
    find: vi.fn(() => ({
      lean: vi
        .fn()
        .mockResolvedValue([
          { vendorId: 'vendor-1', barcode: 'SKU-1', variantId: String(variantId) },
        ]),
    })),
  },
}));
vi.mock('@/models/digikala/variants', () => ({
  default: { find: vi.fn(() => ({ lean: vi.fn().mockResolvedValue([]) })), aggregate: vi.fn() },
}));
vi.mock('@/models/snapp/variants', () => ({
  default: { find: vi.fn(() => ({ lean: vi.fn().mockResolvedValue([]) })) },
}));
vi.mock('@/models/catalog/Product', () => ({
  default: productModel,
}));
vi.mock('@/services/basalaam/updateVarinat', () => ({
  bslVariantUpdate,
  bslVariantPriceUpdate: vi.fn(),
}));
vi.mock('@/services/digikala/veriant-update', () => ({
  updateDgkVariantStockById: vi.fn(),
  updateDgkActivationById: vi.fn(),
}));
vi.mock('@/services/digikala/price-update', () => ({ updateDgkPriceById: vi.fn() }));
vi.mock('@/services/snapp/sync-stock', () => ({ snpSyncStock: vi.fn(), snpSyncPrice: vi.fn() }));
vi.mock('@/services/settings/vendorService', () => ({ getVendors: vi.fn().mockResolvedValue([]) }));
vi.mock('@/services/holoo/stock-limit', () => ({
  assertHolooStockLimit: vi.fn().mockResolvedValue(undefined),
  getHolooStockLimitsForBarcodes: vi.fn().mockResolvedValue(new Map()),
}));
vi.mock('@/services/inventory/variant-inventory-state', () => ({
  setVariantDigikalaReservation: vi.fn(),
}));

describe('marketplace stock push outbox', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    job = undefined;
    syncLinkedVariantToServicesRef = undefined;
    freezeStuckStockDecreasesRef = undefined;
    // Mirrors the real query shape (`findOne(...).lean().exec()`). It used to
    // return a bare `undefined`, which only passed because the frozen lookup
    // silently treated an unexpected query object as "not frozen" — the very
    // fail-open the lookup no longer has.
    productModel.findOne.mockReturnValue(query(null));
    productModel.updateOne.mockReturnValue({ exec: async () => ({ modifiedCount: 1 }) });
    const service = await import('@/services/sync/service-stock');
    syncLinkedVariantToServicesRef = service.syncLinkedVariantToServices;
    freezeStuckStockDecreasesRef = service.freezeStuckStockDecreases;
  });

  it('serializes stock pushes per variant and finishes with the newest target', async () => {
    bslVariantUpdate.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { readback: { verified: true } };
    });

    const first = syncLinkedVariantToServicesRef?.(variantId, 'SKU-1', { stock: 1 });
    const second = syncLinkedVariantToServicesRef?.(variantId, 'SKU-1', { stock: 2 });
    await first;
    const result = await second;

    expect(result).toMatchObject({ attempted: 1, succeeded: 1, failed: 0 });
    expect(bslVariantUpdate).toHaveBeenCalledTimes(2);
    // Both concurrent calls are serialized and the newest target wins.
    expect(bslVariantUpdate.mock.calls.map((call) => call[2])).toEqual([1, 2]);
    expect(job).toMatchObject({
      stock: 2,
      version: 2,
      status: 'applied',
      attemptCount: 0,
      lastAppliedVersion: 2,
      lastAppliedStock: 2,
    });
  });

  it('does not turn a legacy frozen flag into a zero-stock push', async () => {
    productModel.findOne.mockReturnValue(
      query({ variants: [{ inventory: { frozen: true, quantity: 8 } }] }),
    );
    bslVariantUpdate.mockResolvedValue({ readback: { verified: true } });

    const result = await syncLinkedVariantToServicesRef?.(variantId, 'SKU-1', { stock: 8 });

    expect(result).toMatchObject({ attempted: 1, succeeded: 1, failed: 0 });
    expect(bslVariantUpdate).toHaveBeenCalledWith('vendor-1', 'SKU-1', 8);
    expect(job).toMatchObject({
      stock: 8,
      status: 'applied',
    });
  });

  it('does not replace an explicit zero target with the stale site quantity', async () => {
    productModel.findOne.mockReturnValue(
      query({ variants: [{ inventory: { frozen: false, quantity: 8 } }] }),
    );
    bslVariantUpdate.mockResolvedValue({ readback: { verified: true } });

    const result = await syncLinkedVariantToServicesRef?.(variantId, 'SKU-1', { stock: 0 });

    expect(result).toMatchObject({ attempted: 1, succeeded: 1, failed: 0 });
    expect(bslVariantUpdate).toHaveBeenCalledWith('vendor-1', 'SKU-1', 0);
    expect(job).toMatchObject({ stock: 0, status: 'applied' });
  });

  it('forces a fresh upstream request when an applied job is manually resent', async () => {
    bslVariantUpdate.mockResolvedValue({ readback: { verified: true } });

    await syncLinkedVariantToServicesRef?.(variantId, 'SKU-1', { stock: 0 });
    const result = await syncLinkedVariantToServicesRef?.(
      variantId,
      'SKU-1',
      { stock: 0 },
      { force: true },
    );

    expect(result).toMatchObject({ attempted: 1, succeeded: 1, failed: 0 });
    expect(bslVariantUpdate).toHaveBeenCalledTimes(2);
    expect(job).toMatchObject({ version: 2, status: 'applied', lastAppliedStock: 0 });
  });

  it('only reports a stuck decrease during the automatic safety sweep', async () => {
    const result = await freezeStuckStockDecreasesRef?.([
      {
        variantId: String(variantId),
        barcode: 'SKU-1',
        target: 0,
        attemptCount: 3,
        errors: [],
      },
    ]);

    expect(productModel.updateOne).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      frozen: 0,
      requeued: 0,
      observed: 1,
      mutationMode: 'observe',
      errors: [],
    });
    expect(bslVariantUpdate).not.toHaveBeenCalled();
    expect(job).toBeUndefined();
  });

  it('does not automatically retry a terminal failed outbox job', async () => {
    const service = await import('@/services/sync/service-stock');

    await service.processPendingMarketplaceStockPushes(10);

    expect(stockJobModel.find).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'pending' }),
      { variantId: 1 },
    );
  });
});
