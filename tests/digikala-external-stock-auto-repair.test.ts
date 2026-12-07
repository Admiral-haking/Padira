import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getVariantsMock = vi.fn();
const productTypeFindMock = vi.fn();
const productFindMock = vi.fn();
const dgkFindMock = vi.fn();
const bulkWriteMock = vi.fn();

vi.mock('@/models/digikala/variants', () => ({
  default: { find: dgkFindMock, bulkWrite: bulkWriteMock },
  ensureDgkVariantIndexes: vi.fn(),
}));
vi.mock('@/models/catalog/ProductType', () => ({
  default: { find: productTypeFindMock },
}));
vi.mock('@/models/catalog/Product', () => ({
  default: { find: productFindMock },
}));
vi.mock('@/services/digikala/get-variants', () => ({ dgkGetVariants: getVariantsMock }));
vi.mock('@/services/digikala/open-api', () => ({ parseDgkRateLimitResetMs: () => 0 }));
vi.mock('@/services/observability/marketplace-inventory-log', () => ({
  logDgkExternalStockChange: vi.fn(),
}));
vi.mock('@/services/sync/service-stock', () => ({ syncLinkedVariantToServices: vi.fn() }));
vi.mock('@/services/inventory/variant-inventory-state', () => ({
  setVariantDigikalaReservation: vi.fn(),
}));

describe('Digikala external stock auto repair scheduling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    productTypeFindMock.mockReturnValue({ lean: vi.fn().mockResolvedValue([]) });
    bulkWriteMock.mockResolvedValue(undefined);
  });

  it('requests a read-back-aware outbound push for a verified provider-side drift', async () => {
    const variantId = new Types.ObjectId('507f1f77bcf86cd799439011');
    getVariantsMock.mockResolvedValue({
      items: [
        {
          supplier_code: 'SKU-1',
          marketplace_seller_stock: 1,
          product_variant_id: 123,
          product_id: 456,
          title: 'کالا',
          price_sale: 1000,
          price_list: 1000,
          promotion_price: 0,
          is_in_promotion: false,
          image_src: '',
          product_url: '',
          digikala_reservation: 0,
          seller_reservation: 0,
          warehouse_stock: 0,
          on_the_way_stock: 0,
          active: true,
          is_archived: false,
        },
      ],
      pager: { total_pages: 1, page: 1 },
      rate_limit: { current: 1, max: 10, resetTime: { date: '' } },
    });
    productFindMock.mockResolvedValue([
      {
        _id: new Types.ObjectId('507f1f77bcf86cd799439012'),
        title: 'کالا',
        productTypeId: new Types.ObjectId('507f1f77bcf86cd799439013'),
        variants: [
          {
            _id: variantId,
            sku: 'SKU-1',
            barcode: 'SKU-1',
            price: { amount: 100 },
            attributeValues: [],
            inventory: { baseQuantity: 0, quantity: 0, reservations: {} },
          },
        ],
      },
    ]);
    dgkFindMock.mockReturnValue({
      lean: vi.fn().mockResolvedValue([
        {
          dgkVariantId: 123,
          variantId,
          productId: new Types.ObjectId('507f1f77bcf86cd799439012'),
          quantity: 0,
          digikalaReservation: 0,
          sellerReservation: 0,
          lastIntendedSellerStock: 0,
        },
      ]),
    });

    const { getDgkVariantSync } = await import('@/services/digikala/sync-variants');
    const result = await getDgkVariantSync('vendor-1', { autoRepairExternalStock: true });

    expect(result.pushVariantIds).toEqual([String(variantId)]);
  });
});
