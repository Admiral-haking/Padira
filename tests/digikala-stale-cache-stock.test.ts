import { beforeEach, describe, expect, it, vi } from 'vitest';

const openApi = vi.hoisted(() => vi.fn());
const findOne = vi.hoisted(() => vi.fn());
const updateMany = vi.hoisted(() => vi.fn().mockResolvedValue({ modifiedCount: 1 }));

vi.mock('@/services/http/client', () => ({ PUT: vi.fn() }));
vi.mock('@/services/digikala/price-reference-repair', () => ({
  withReferencePriceRepair: vi.fn((_vendorId, _variantId, operation) => operation()),
}));
vi.mock('@/digikala/utils/token', () => ({
  getDgkToken: vi.fn().mockResolvedValue('token'),
  forceDgkRefreshToken: vi.fn(),
}));
vi.mock('@/digikala/utils/user-agent', () => ({
  getDgkSelfTokenHeaders: vi.fn().mockResolvedValue({ Authorization: 'Bearer token' }),
}));
vi.mock('@/models/digikala/variants', () => ({
  default: { findOne, updateMany },
}));
vi.mock('@/services/digikala/open-api', () => ({ dgkOpenApiRequest: openApi }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/services/marketplace/adapter-contract', () => ({
  executeMarketplaceMutation: vi.fn(async ({ execute, readback, matches }: any) => {
    const response = await execute();
    const observed = await readback();
    if (!matches(observed)) throw new Error('marketplace read-back mismatch');
    return { response, readback: observed };
  }),
  withMarketplaceRetry: vi.fn(async ({ operation }: any) => operation()),
  pollMarketplaceReadback: vi.fn(async (options: any) => options.read()),
}));

describe('Digikala stock writes with a stale inactive cache', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        active: false,
        archived: false,
        linkageIssue: 'digikala_sales_locked_or_inactive',
        digikalaReservation: 0,
        sellerReservation: 0,
      }),
    });
    openApi.mockImplementation(({ method, path }: { method: string; path: string[] }) => {
      if (method === 'GET' && path[0] === 'variants' && path.length === 2) {
        return Promise.resolve({ data: { active: true } });
      }
      if (method === 'PATCH' && path.includes('seller-stock')) {
        return Promise.resolve({ data: { seller_stock: 3, rate_limit: { current: 1, max: 10 } } });
      }
      if (method === 'GET' && path.includes('seller-stock')) {
        return Promise.resolve({ data: { seller_stock: 3 } });
      }
      throw new Error(`unexpected Digikala call: ${method} ${path.join('/')}`);
    });
  });

  it('does not turn a stale inactive cache into a local stock lock', async () => {
    const { updateDgkVariantStockById } = await import('@/services/digikala/veriant-update');

    await expect(updateDgkVariantStockById('vendor', 123, 3)).resolves.toMatchObject({
      ok: true,
      stock: 3,
      observedStock: 3,
    });
    expect(openApi).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'PATCH', path: ['variants', '123', 'seller-stock'] }),
    );
    expect(updateMany).toHaveBeenCalledWith(
      { vendorId: 'vendor', dgkVariantId: 123 },
      expect.objectContaining({
        $set: expect.objectContaining({ quantity: 3 }),
        $unset: expect.objectContaining({ linkageIssue: '', activationError: '' }),
      }),
    );
  });
});
