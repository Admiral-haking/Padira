import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  updateStock: vi.fn(),
  updateActivation: vi.fn(),
  bslUpdate: vi.fn(),
  snpStock: vi.fn(),
  dgkFind: vi.fn(),
  dgkFindOne: vi.fn(),
  dgkUpdateMany: vi.fn(),
  bslFindOne: vi.fn(),
  snpFindOne: vi.fn(),
  resolveCeiling: vi.fn(),
}));

function query<T>(value: T) {
  return { lean: vi.fn().mockResolvedValue(value) };
}

vi.mock('@/lib/auth', () => ({
  requirePermission: vi.fn().mockResolvedValue({ id: 'admin' }),
}));
vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/http', () => ({
  jsonError: (status: number, error: string) =>
    new Response(JSON.stringify({ error }), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
}));
vi.mock('@/services/digikala/veriant-update', () => ({
  updateDgkVariantStockById: mocks.updateStock,
  updateDgkActivationById: mocks.updateActivation,
}));
vi.mock('@/services/digikala/price-update', () => ({
  updateDgkPriceById: vi.fn(),
  createDgkSmartDiscount: vi.fn(),
}));
vi.mock('@/services/basalaam/updateVarinat', () => ({
  bslVariantPriceUpdate: vi.fn(),
  bslVariantUpdate: mocks.bslUpdate,
  bslVariantDiscountUpdate: vi.fn(),
}));
vi.mock('@/services/snapp/sync-stock', () => ({
  snpSyncPrice: vi.fn(),
  snpSyncStock: mocks.snpStock,
  snpSyncSpecialPrice: vi.fn(),
}));
vi.mock('@/models/digikala/variants', () => ({
  default: {
    find: mocks.dgkFind,
    findOne: mocks.dgkFindOne,
    updateMany: mocks.dgkUpdateMany,
  },
}));
vi.mock('@/models/basalaam/variants', () => ({ default: { findOne: mocks.bslFindOne } }));
vi.mock('@/models/snapp/variants', () => ({ default: { findOne: mocks.snpFindOne } }));
vi.mock('@/observability/audit-log', () => ({
  actorFromRequestHeaders: vi.fn(() => ({ id: 'admin' })),
  logAuditLater: vi.fn(),
  requestContext: vi.fn(() => ({})),
}));
vi.mock('@/services/holoo/stock-limit', () => ({
  assertHolooStockLimit: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/jalali', () => ({
  normalizeDateInput: (value?: string) => value,
}));
vi.mock('@/services/inventory/marketplace-stock-policy', () => ({
  resolveMarketplaceStockCeiling: mocks.resolveCeiling,
  marketplaceSiteVariantPolicyFailure: () => null,
  marketplaceStockPolicyMessage: vi.fn(() => 'policy error'),
}));

describe('marketplace variant control Digikala activation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateStock.mockResolvedValue({ ok: true, stock: 3 });
    mocks.updateActivation.mockResolvedValue({ ok: true, active: true });
    mocks.bslUpdate.mockResolvedValue({ ok: true, observedStock: 3 });
    mocks.snpStock.mockResolvedValue({ ok: true, observedStock: 3 });
    mocks.resolveCeiling.mockResolvedValue({
      ceiling: 3,
      frozen: false,
      variantId: '507f1f77bcf86cd799439011',
    });
    mocks.dgkFind.mockReturnValue(query([{ dgkVariantId: 123 }]));
    mocks.dgkFindOne.mockReturnValue(query({ price: 1000, quantity: 3 }));
    mocks.bslFindOne.mockReturnValue(query(null));
    mocks.snpFindOne.mockReturnValue(query(null));
    mocks.dgkUpdateMany.mockReturnValue(query(null));
  });

  it('allows an explicit activation to reconcile a stale cached inactive state', async () => {
    const { PATCH } = await import('@/app/api/marketplace/variant-control/route');
    const response = await PATCH(
      new NextRequest('http://localhost/api/marketplace/variant-control', {
        method: 'PATCH',
        body: JSON.stringify({
          service: 'dgk',
          vendorId: 'vendor-1',
          barcode: 'SKU-1',
          dgkVariantId: 123,
          active: true,
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.updateStock).toHaveBeenCalledWith('vendor-1', 123, 3, {
      allowInactive: true,
    });
    expect(mocks.updateActivation).toHaveBeenCalledWith('vendor-1', 123, true);
  });

  it('does not block a stock update because of a legacy local freeze flag', async () => {
    mocks.resolveCeiling.mockResolvedValue({
      ceiling: 3,
      frozen: true,
      active: true,
      frozenReason: 'فریز خودکار: ارسال کاهش موجودی ناموفق ماند',
      variantId: '507f1f77bcf86cd799439011',
    });

    const { PATCH } = await import('@/app/api/marketplace/variant-control/route');
    const response = await PATCH(
      new NextRequest('http://localhost/api/marketplace/variant-control', {
        method: 'PATCH',
        body: JSON.stringify({
          service: 'dgk',
          vendorId: 'vendor-1',
          barcode: 'SKU-1',
          dgkVariantId: 123,
          stock: 1,
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.updateStock).toHaveBeenCalledWith('vendor-1', 123, 1);
  });

  it('turns a Basalam active toggle into a stock mutation instead of a false success', async () => {
    const { PATCH } = await import('@/app/api/marketplace/variant-control/route');
    const response = await PATCH(
      new NextRequest('http://localhost/api/marketplace/variant-control', {
        method: 'PATCH',
        body: JSON.stringify({
          service: 'bsl',
          vendorId: 'basalam-1',
          barcode: 'SKU-1',
          active: true,
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.bslUpdate).toHaveBeenCalledWith('basalam-1', 'SKU-1', 3);
  });

  it('turns a Snapp active toggle into a stock mutation instead of a false success', async () => {
    const { PATCH } = await import('@/app/api/marketplace/variant-control/route');
    const response = await PATCH(
      new NextRequest('http://localhost/api/marketplace/variant-control', {
        method: 'PATCH',
        body: JSON.stringify({
          service: 'snp',
          vendorId: 'snapp-1',
          barcode: 'SKU-1',
          active: false,
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.snpStock).toHaveBeenCalledWith('snapp-1', [{ sku: 'SKU-1', stock: 0 }]);
  });

  it('preserves a marketplace rate-limit status instead of rewriting it to HTTP 400', async () => {
    mocks.bslUpdate.mockRejectedValueOnce({
      status: 429,
      data: { message: 'rate limited', retry_after: 2 },
    });

    const { PATCH } = await import('@/app/api/marketplace/variant-control/route');
    const response = await PATCH(
      new NextRequest('http://localhost/api/marketplace/variant-control', {
        method: 'PATCH',
        body: JSON.stringify({
          service: 'bsl',
          vendorId: 'basalam-1',
          barcode: 'SKU-1',
          stock: 1,
        }),
      }),
    );

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toMatchObject({ error: 'rate limited', status: 429 });
  });
});
