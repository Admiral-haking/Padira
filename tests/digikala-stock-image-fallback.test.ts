import { beforeEach, describe, expect, it, vi } from 'vitest';

const openApi = vi.hoisted(() => vi.fn());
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
  default: {
    findOne: vi.fn(() => ({ lean: vi.fn().mockResolvedValue({ archived: false }) })),
    updateMany,
  },
}));
vi.mock('@/services/digikala/open-api', () => ({ dgkOpenApiRequest: openApi }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/services/marketplace/adapter-contract', () => ({
  executeMarketplaceMutation: vi.fn(),
  withMarketplaceRetry: vi.fn(),
  pollMarketplaceReadback: vi.fn(async (options) => options.read()),
}));

describe('Digikala stock update stays independent from activation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    openApi.mockImplementation(
      ({
        method,
        path,
        body,
      }: {
        method: string;
        path: string[];
        body?: { activation?: boolean };
      }) => {
        if (
          method === 'PUT' &&
          path.includes('activation') &&
          path.includes('123') &&
          body?.activation === true
        ) {
          const error = new Error('امکان فعال‌سازی تنوع بدون تصویر اصلی وجود ندارد.');
          Object.assign(error, {
            status: 400,
            data: { errors: [['امکان فعال‌سازی تنوع بدون تصویر اصلی وجود ندارد.']] },
          });
          return Promise.reject(error);
        }
        return Promise.resolve({ data: { seller_stock: 3, rate_limit: { current: 1, max: 10 } } });
      },
    );
  });

  it('persists and confirms stock without invoking activation validation', async () => {
    const { updateDgkVariantStockById } = await import('@/services/digikala/veriant-update');

    await expect(updateDgkVariantStockById('vendor', 123, 3)).resolves.toMatchObject({
      ok: true,
      stock: 3,
      observedStock: 3,
    });
    expect(openApi).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'PATCH', body: { seller_stock: 3 } }),
    );
    expect(openApi).not.toHaveBeenCalledWith(expect.objectContaining({ method: 'PUT' }));
    expect(updateMany).toHaveBeenCalledWith(
      { vendorId: 'vendor', dgkVariantId: 123 },
      expect.objectContaining({ $set: expect.objectContaining({ quantity: 3 }) }),
    );
  });
});
