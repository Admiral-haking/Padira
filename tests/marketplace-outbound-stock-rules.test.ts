import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  marketplaceAcceptedStockExpressions,
  marketplaceBufferedStockMongoExpression,
} from '@/lib/marketplace-stock';

/**
 * The rules every outbound stock number must obey, on EVERY path that can write
 * one. Each case here stands for a way a listing silently ended up advertising
 * stock the site did not intend to expose.
 */

const variantId = new Types.ObjectId('507f1f77bcf86cd799439011');
const otherVariantId = new Types.ObjectId('507f1f77bcf86cd799439022');

const updateDgkVariantStockById = vi.fn();
const bslVariantUpdate = vi.fn();
const snpSyncStock = vi.fn();
const snappAdminMutationAllowed = vi.hoisted(() => vi.fn(() => true));
const getVendors = vi.hoisted(() => vi.fn());

let dgkRows: any[] = [];
let bslRows: any[] = [];
let snpRows: any[] = [];

function query<T>(value: T) {
  return { lean: () => ({ exec: async () => value }), exec: async () => value };
}

const productModel = { findOne: vi.fn(), aggregate: vi.fn(), updateOne: vi.fn() };

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/catalog/Product', () => ({ default: productModel }));
vi.mock('@/models/digikala/variants', () => ({
  default: {
    find: vi.fn((filter?: { barcode?: string }) => ({
      lean: vi.fn(async () =>
        filter?.barcode ? dgkRows.filter((row) => row.barcode === filter.barcode) : dgkRows,
      ),
    })),
    aggregate: vi.fn(),
  },
}));
vi.mock('@/models/basalaam/variants', () => ({
  default: { find: vi.fn(() => ({ lean: vi.fn(async () => bslRows) })) },
}));
vi.mock('@/models/snapp/variants', () => ({
  default: { find: vi.fn(() => ({ lean: vi.fn(async () => snpRows) })) },
}));
vi.mock('@/models/inventory/MarketplaceStockPushJob', () => ({
  default: {},
  ensureMarketplaceStockPushJobIndexes: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/services/digikala/veriant-update', () => ({
  updateDgkVariantStockById,
  updateDgkActivationById: vi.fn(),
}));
vi.mock('@/services/digikala/price-update', () => ({ updateDgkPriceById: vi.fn() }));
vi.mock('@/services/basalaam/updateVarinat', () => ({
  bslVariantUpdate,
  bslVariantPriceUpdate: vi.fn(),
}));
vi.mock('@/services/snapp/sync-stock', () => ({ snpSyncStock, snpSyncPrice: vi.fn() }));
vi.mock('@/services/snapp/automatic-sync-policy', () => ({
  isSnappAutomaticSyncEnabled: () => false,
  isSnappAdminMutationAllowed: snappAdminMutationAllowed,
}));
vi.mock('@/services/settings/vendorService', () => ({ getVendors }));
vi.mock('@/services/holoo/stock-limit', () => ({
  assertHolooStockLimit: vi.fn().mockResolvedValue(undefined),
  getHolooStockLimitsForBarcodes: vi.fn().mockResolvedValue(new Map()),
}));
vi.mock('@/services/settings/settingsService', () => ({
  getMarketplaceStockBuffer: () => 0,
  canRunMarketplaceInventorySync: () => true,
}));
vi.mock('@/services/sync/variant-sync-payload', () => ({
  recordVariantSyncOutboundLater: vi.fn(),
  recordVariantSyncPendingLater: vi.fn(),
}));
vi.mock('@/services/inventory/variant-inventory-state', () => ({
  setVariantDigikalaReservation: vi.fn(),
}));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));

describe('accepted marketplace stock states', () => {
  it('offers only the plain values when no buffer is configured', () => {
    expect(marketplaceAcceptedStockExpressions('$available', [], 0)).toHaveLength(1);
    expect(marketplaceAcceptedStockExpressions('$available', ['$reserved'], 0)).toHaveLength(3);
    expect(marketplaceBufferedStockMongoExpression('$available', 0)).toEqual(
      marketplaceAcceptedStockExpressions('$available', [], 0)[0],
    );
  });

  it('adds the buffered twin so a configured buffer is not read as permanent drift', () => {
    // Without this the push sends `available − buffer` while every detector only
    // accepted `available`, so each linked variant was flagged forever and the
    // reconcile budget went on re-pushing non-problems.
    expect(marketplaceAcceptedStockExpressions('$available', [], 2)).toHaveLength(2);
    expect(marketplaceAcceptedStockExpressions('$available', ['$reserved'], 2)).toHaveLength(5);
  });
});

describe('linked marketplace row resolution', () => {
  let pushDirect:
    | ((
        variantId: unknown,
        barcode: string | undefined,
        payload: { stock?: number; price?: number },
        options?: { allowSnapp?: boolean },
      ) => Promise<any>)
    | undefined;

  beforeEach(async () => {
    vi.clearAllMocks();
    dgkRows = [];
    bslRows = [];
    snpRows = [];
    snappAdminMutationAllowed.mockReturnValue(true);
    getVendors.mockResolvedValue([]);
    updateDgkVariantStockById.mockResolvedValue({ readback: { verified: true } });
    bslVariantUpdate.mockResolvedValue({ readback: { verified: true } });
    snpSyncStock.mockResolvedValue({ readback: { verified: true }, observedStock: 9 });
    productModel.findOne.mockReturnValue(query(null));
    pushDirect = (await import('@/services/sync/service-stock')).pushLinkedVariantToServicesDirect;
  });

  it('pushes to a barcode-linked vendor even when another vendor is linked by variantId', async () => {
    // The old code returned ONLY the variantId matches whenever any existed, so
    // vendor-2's row never received stock — while the comparison views (joined on
    // variantId OR barcode) kept reporting it as out of sync forever.
    dgkRows = [
      { vendorId: 'vendor-1', barcode: 'SKU-1', variantId, dgkVariantId: 11 },
      { vendorId: 'vendor-2', barcode: 'SKU-1', dgkVariantId: 22 },
    ];

    const result = await pushDirect?.(variantId, 'SKU-1', { stock: 5 });

    expect(result).toMatchObject({ attempted: 2, succeeded: 2, failed: 0 });
    expect(updateDgkVariantStockById.mock.calls.map((call) => call[0]).sort()).toEqual([
      'vendor-1',
      'vendor-2',
    ]);
  });

  it('counts every unverified provider result as pending', async () => {
    getVendors.mockImplementation(async (service: string) =>
      service === 'dgk' ? ['vendor-1'] : [],
    );
    dgkRows = [
      { vendorId: 'vendor-1', barcode: 'SKU-pending-1', variantId, dgkVariantId: 11 },
      { vendorId: 'vendor-1', barcode: 'SKU-pending-2', variantId, dgkVariantId: 12 },
    ];
    updateDgkVariantStockById.mockResolvedValue({});

    const { syncServiceStock } = await import('@/services/sync/service-stock');
    const result = await syncServiceStock([
      { barcode: 'SKU-pending-1', stock: 5 },
      { barcode: 'SKU-pending-2', stock: 6 },
    ]);

    expect(result).toMatchObject({ attempted: 2, succeeded: 0, pending: 2, failed: 0 });
  });

  it('never pushes onto a row that belongs to a different variant', async () => {
    dgkRows = [
      { vendorId: 'vendor-1', barcode: 'SKU-1', variantId: otherVariantId, dgkVariantId: 9 },
    ];

    const result = await pushDirect?.(variantId, 'SKU-1', { stock: 5 });

    expect(result).toMatchObject({ attempted: 0, failed: 0 });
    expect(updateDgkVariantStockById).not.toHaveBeenCalled();
  });

  it('reports an ambiguous mapping as a failure instead of a silent skip', async () => {
    // Counted as `attempted: 0` before, which the periodic push read as "clean"
    // and let the durable watermark move past a listing that never got updated.
    // Two DISTINCT dgkVariantIds = two real listings; picking one is a guess.
    dgkRows = [
      { vendorId: 'vendor-1', barcode: 'SKU-1', dgkVariantId: 11 },
      { vendorId: 'vendor-1', barcode: 'SKU-1', dgkVariantId: 12 },
    ];

    const result = await pushDirect?.(variantId, 'SKU-1', { stock: 5 });

    expect(result).toMatchObject({ attempted: 1, succeeded: 0, failed: 1 });
    expect(updateDgkVariantStockById).not.toHaveBeenCalled();
  });

  it('collapses duplicate Basalam/Snapp rows instead of calling them ambiguous', async () => {
    // Regression: Basalam and Snapp are pushed BY BARCODE, so duplicate rows for
    // one (vendor, barcode) are the same listing described twice. Treating them
    // as ambiguous took six production variants out of sync — every run reported
    // a failure, the outbox retried forever, and the watermark stopped advancing.
    bslRows = [
      { vendorId: 'vendor-9', barcode: 'SKU-1', variantId },
      { vendorId: 'vendor-9', barcode: 'SKU-1', variantId },
    ];

    const result = await pushDirect?.(variantId, 'SKU-1', { stock: 7 });

    expect(result).toMatchObject({ attempted: 1, succeeded: 1, failed: 0 });
    expect(bslVariantUpdate).toHaveBeenCalledTimes(1);
    expect(bslVariantUpdate).toHaveBeenCalledWith('vendor-9', 'SKU-1', 7);
  });

  it('pushes to EVERY Digikala listing the variant owns, rather than refusing to choose', async () => {
    // Straight from production: one site variant linked to two Digikala listings
    // in the same vendor, same barcode, different dgkVariantId. Both rows carry
    // OUR variantId, so both are ours and both must get the stock. Calling this
    // "ambiguous" and pushing to neither is how stock updates stopped entirely.
    dgkRows = [
      { vendorId: 'پادیرا شاپ', barcode: '004-000954', variantId, dgkVariantId: 11 },
      { vendorId: 'پادیرا شاپ', barcode: '004-000954', variantId, dgkVariantId: 12 },
    ];

    const result = await pushDirect?.(variantId, '004-000954', { stock: 6 });

    expect(result).toMatchObject({ attempted: 2, succeeded: 2, failed: 0 });
    expect(updateDgkVariantStockById.mock.calls.map((call) => call[1]).sort()).toEqual([11, 12]);
  });

  it('fans out one variant to Digikala and Snapp independently', async () => {
    dgkRows = [{ vendorId: 'dgk-1', barcode: 'SKU-1', variantId, dgkVariantId: 31 }];
    snpRows = [{ vendorId: 'snp-1', barcode: 'SKU-1', variantId }];

    const result = await pushDirect?.(variantId, 'SKU-1', { stock: 8 }, { allowSnapp: true });

    expect(result).toMatchObject({ attempted: 2, succeeded: 2, failed: 0 });
    expect(updateDgkVariantStockById).toHaveBeenCalledWith('dgk-1', 31, 8);
    expect(snpSyncStock).toHaveBeenCalledWith('snp-1', [{ sku: 'SKU-1', stock: 8 }]);
  });

  it('does not let an explicit marker bypass the Snapp mutation kill switch', async () => {
    snappAdminMutationAllowed.mockReturnValue(false);
    dgkRows = [{ vendorId: 'dgk-1', barcode: 'SKU-1', variantId, dgkVariantId: 31 }];
    snpRows = [{ vendorId: 'snp-1', barcode: 'SKU-1', variantId }];

    const result = await pushDirect?.(variantId, 'SKU-1', { stock: 8 }, { allowSnapp: true });

    expect(result).toMatchObject({ attempted: 1, succeeded: 1, failed: 0 });
    expect(updateDgkVariantStockById).toHaveBeenCalledWith('dgk-1', 31, 8);
    expect(snpSyncStock).not.toHaveBeenCalled();
  });

  it.each([0, 1, 2, 5, 20])(
    'fans out safely to %s Digikala listings without an implicit count limit',
    async (count) => {
      dgkRows = Array.from({ length: count }, (_, index) => ({
        vendorId: `dgk-vendor-${index + 1}`,
        barcode: 'SKU-many',
        variantId,
        dgkVariantId: index + 1,
      }));

      const result = await pushDirect?.(variantId, 'SKU-many', { stock: 9 }, { allowSnapp: true });

      expect(result).toMatchObject({ attempted: count, succeeded: count, failed: 0 });
      expect(updateDgkVariantStockById).toHaveBeenCalledTimes(count);
    },
  );

  it.each([0, 1, 2, 5, 20])(
    'fans out safely to %s Basalam listings without an implicit count limit',
    async (count) => {
      bslRows = Array.from({ length: count }, (_, index) => ({
        vendorId: `bsl-vendor-${index + 1}`,
        barcode: 'SKU-many',
        variantId,
      }));

      const result = await pushDirect?.(variantId, 'SKU-many', { stock: 9 }, { allowSnapp: true });

      expect(result).toMatchObject({ attempted: count, succeeded: count, failed: 0 });
      expect(bslVariantUpdate).toHaveBeenCalledTimes(count);
      expect(bslVariantUpdate.mock.calls.map((call) => call[2])).toEqual(
        Array.from({ length: count }, () => 9),
      );
    },
  );

  it.each([0, 1, 2, 5, 20])(
    'fans out safely to %s Snapp listings without an implicit count limit',
    async (count) => {
      snpRows = Array.from({ length: count }, (_, index) => ({
        vendorId: `snp-vendor-${index + 1}`,
        barcode: 'SKU-many',
        variantId,
      }));
      snpSyncStock.mockResolvedValue({ readback: { verified: true }, observedStock: 9 });

      const result = await pushDirect?.(variantId, 'SKU-many', { stock: 9 }, { allowSnapp: true });

      expect(result).toMatchObject({ attempted: count, succeeded: count, failed: 0 });
      expect(snpSyncStock).toHaveBeenCalledTimes(count);
      expect(snpSyncStock.mock.calls.map((call) => call[1])).toEqual(
        Array.from({ length: count }, () => [{ sku: 'SKU-many', stock: 9 }]),
      );
    },
  );

  it('collapses duplicate Digikala rows that point at the SAME listing', async () => {
    dgkRows = [
      { vendorId: 'vendor-1', barcode: 'SKU-1', variantId, dgkVariantId: 11 },
      { vendorId: 'vendor-1', barcode: 'SKU-1', variantId, dgkVariantId: 11 },
    ];

    const result = await pushDirect?.(variantId, 'SKU-1', { stock: 5 });

    expect(result).toMatchObject({ attempted: 1, succeeded: 1, failed: 0 });
    expect(updateDgkVariantStockById).toHaveBeenCalledTimes(1);
  });

  it('blocks one ambiguous vendor without dropping the healthy ones', async () => {
    dgkRows = [
      { vendorId: 'vendor-1', barcode: 'SKU-1', dgkVariantId: 11 },
      { vendorId: 'vendor-1', barcode: 'SKU-1', dgkVariantId: 12 },
    ];
    bslRows = [{ vendorId: 'vendor-9', barcode: 'SKU-1', variantId }];

    const result = await pushDirect?.(variantId, 'SKU-1', { stock: 5 });

    expect(result).toMatchObject({ attempted: 2, succeeded: 1, failed: 1 });
    expect(bslVariantUpdate).toHaveBeenCalledWith('vendor-9', 'SKU-1', 5);
  });

  it('does not turn a legacy frozen flag into a zero-stock push', async () => {
    productModel.findOne.mockReturnValue(
      query({ variants: [{ inventory: { frozen: true, quantity: 12 } }] }),
    );
    bslRows = [{ vendorId: 'vendor-9', barcode: 'SKU-1', variantId }];

    await pushDirect?.(variantId, 'SKU-1', { stock: 12 });

    expect(bslVariantUpdate).toHaveBeenCalledWith('vendor-9', 'SKU-1', 12);
  });
});
