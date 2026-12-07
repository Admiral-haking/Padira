import { beforeEach, describe, expect, it, vi } from 'vitest';

const updateProducts = vi.hoisted(() => vi.fn());
const getProductDetails = vi.hoisted(() => vi.fn());
const updateMany = vi.hoisted(() => vi.fn().mockResolvedValue({ modifiedCount: 1 }));
const findMappings = vi.hoisted(() => vi.fn());
const findSiteProducts = vi.hoisted(() => vi.fn());
const findDgkMappings = vi.hoisted(() => vi.fn());

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn() }));
vi.mock('@/models/catalog/Product', () => ({
  default: {
    find: findSiteProducts.mockImplementation(() => ({
      lean: vi.fn().mockResolvedValue([
        {
          variants: [
            {
              barcode: 'SKU-1',
              price: { amount: 1_000_000 },
              inventory: { quantity: 1, frozen: false },
            },
          ],
        },
      ]),
    })),
  },
}));
vi.mock('@/models/snapp/variants', () => ({
  default: {
    find: vi.fn(() => ({
      lean: vi.fn().mockResolvedValue([
        {
          barcode: 'SKU-1',
          variantId: 'variant-1',
          snpProductId: 'product-1',
          price: 1_000_000,
        },
      ]),
    })),
    updateMany,
  },
}));
vi.mock('@/models/digikala/variants', () => ({
  default: { find: findDgkMappings },
}));
vi.mock('@/snapp/api', () => ({
  snpGetVendors: vi.fn().mockResolvedValue({ data: [{ id: 'branch-1' }] }),
  snpUpdateProducts: updateProducts,
  snpGetProductDetails: getProductDetails,
}));
vi.mock('@/services/settings/settingsService', () => ({ getMarketplaceStockBuffer: () => 0 }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/services/marketplace/adapter-contract', () => ({
  executeMarketplaceMutation: vi.fn(async (options) => ({ response: await options.execute() })),
  marketplaceErrorDetails: vi.fn(() => ({ code: 'unknown' })),
  pollMarketplaceReadback: vi.fn((options) => options.read()),
}));

describe('Snapp active campaign stock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findDgkMappings.mockImplementation(() => ({ lean: vi.fn().mockResolvedValue([]) }));
    findSiteProducts.mockImplementation(() => ({
      lean: vi.fn().mockResolvedValue([
        {
          variants: [
            {
              barcode: 'SKU-1',
              price: { amount: 1_000_000 },
              inventory: { quantity: 1, frozen: false },
            },
          ],
        },
      ]),
    }));
    findMappings.mockImplementation(() => ({
      lean: vi.fn().mockResolvedValue([
        {
          barcode: 'SKU-1',
          variantId: 'variant-1',
          snpProductId: 'product-1',
          price: 1_000_000,
        },
      ]),
    }));
    updateProducts.mockResolvedValue({
      status: true,
      data: [
        {
          sku: 'SKU-1',
          inventory_product_id: 'product-1',
          status: true,
          messages: [],
        },
      ],
    });
    getProductDetails.mockReset();
    getProductDetails
      .mockResolvedValueOnce({
        data: {
          price: 51_540_000,
          stock: 4,
          discount: {
            special_price: 800_000,
            stock: 4,
            start_at: '2026-09-25 17:01:00',
            end_at: '2026-12-21 01:00:00',
          },
        },
      })
      .mockResolvedValue({ data: { stock: 1, discount: { stock: 1 } } });
  });

  it('resends the active campaign fields with the new stock', async () => {
    const { snpSyncStock } = await import('@/services/snapp/sync-stock');

    await snpSyncStock('vendor-1', [{ sku: 'SKU-1', stock: 1 }]);

    expect(updateProducts).toHaveBeenCalledWith('vendor-1', 'branch-1', {
      products: [
        expect.objectContaining({
          sku: 'SKU-1',
          stock: 1,
          special_price: 800_000,
          special_price_stock: 1,
          special_price_start_at: '2026-09-25',
          special_price_end_at: '2026-12-21',
        }),
      ],
    });
    expect(updateMany).toHaveBeenCalled();
  });

  it('rejects a duplicate SKU when Snapp updates a different product id', async () => {
    updateProducts.mockResolvedValue({
      status: true,
      data: [
        {
          sku: 'SKU-1',
          inventory_product_id: 'another-product',
          status: true,
          messages: [],
        },
      ],
    });
    const { snpSyncStock } = await import('@/services/snapp/sync-stock');

    await expect(snpSyncStock('vendor-1', [{ sku: 'SKU-1', stock: 1 }])).rejects.toThrow(
      'snapp_duplicate_sku_target_mismatch:vendor-1:branch-1:SKU-1:expected=product-1:updated=another-product',
    );
    expect(updateMany).not.toHaveBeenCalled();
  });
});
