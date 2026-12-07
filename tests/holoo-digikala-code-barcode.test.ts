import { describe, expect, it, vi, beforeEach } from 'vitest';

const bslFindOne = vi.fn();
const dgkFindOne = vi.fn();
const snpFindOne = vi.fn();
const productFindOne = vi.fn();

const lean = (value: unknown) => ({ lean: vi.fn().mockResolvedValue(value) });

vi.mock('@/models/catalog/Product', () => ({ default: { findOne: productFindOne } }));
vi.mock('@/models/digikala/variants', () => ({ default: { findOne: dgkFindOne } }));
vi.mock('@/models/basalaam/variants', () => ({ default: { findOne: bslFindOne } }));
vi.mock('@/models/snapp/variants', () => ({ default: { findOne: snpFindOne } }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/holoo/constants/config', () => ({ HOLOO_CONNECTION_ID: 'default' }));
vi.mock('@/services/settings/servicesService', () => ({
  getServiceInfo: vi.fn().mockResolvedValue(null),
  setServiceInfo: vi.fn(),
}));
vi.mock('@/services/holoo/customer', () => ({
  createHolooCustomer: vi.fn(),
  listHolooCustomers: vi.fn(),
}));
vi.mock('@/services/holoo/product', () => ({
  createHolooProduct: vi.fn(),
  listHolooProducts: vi.fn(),
}));
vi.mock('@/services/holoo/subgroup', () => ({ resolveSidegroupForBarcode: vi.fn() }));

const { barcodeForMarketplaceItem } = await import('@/services/holoo/sync-invoice-resolvers');

/**
 * Basalam rows imported from a Digikala listing store that listing's `dkp-…`
 * code where the site accounting barcode belongs. Holoo has no SideGroup for a
 * `dkp` prefix, so those order lines failed with `unmapped_prefix` and took the
 * whole order down with them.
 */
describe('marketplace barcode resolution for Digikala listing codes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    productFindOne.mockReturnValue(lean(null));
    dgkFindOne.mockReturnValue(lean(null));
    snpFindOne.mockReturnValue(lean(null));
  });

  it('translates a dkp- code through the Digikala variant table', async () => {
    bslFindOne.mockReturnValue(lean({ barcode: 'dkp-3814-12366324', variantId: '' }));
    dgkFindOne.mockReturnValue(lean({ barcode: '003-002251', variantId: 'v1' }));

    const barcode = await barcodeForMarketplaceItem('basalaam', '36126788', 'پادیرا');

    expect(barcode).toBe('003-002251');
    // Looked up by the product id embedded in the code, not the whole string.
    expect(dgkFindOne.mock.calls[0][0]).toEqual({
      $or: [{ dgkProductId: 12366324 }, { dgkVariantId: 12366324 }],
    });
  });

  it('falls back to the linked site variant when the Digikala row has no barcode', async () => {
    bslFindOne.mockReturnValue(lean({ barcode: 'dkp-3814-9032041', variantId: '' }));
    dgkFindOne.mockReturnValue(lean({ barcode: '', variantId: 'site-1' }));
    productFindOne.mockReturnValue(lean({ variants: [{ _id: 'site-1', barcode: '003-002269' }] }));

    expect(await barcodeForMarketplaceItem('basalaam', '1', 'پادیرا')).toBe('003-002269');
  });

  it('keeps the code as-is when Digikala does not know it', async () => {
    bslFindOne.mockReturnValue(lean({ barcode: 'dkp-3814-9608617', variantId: '' }));
    dgkFindOne.mockReturnValue(lean(null));

    expect(await barcodeForMarketplaceItem('basalaam', '1', 'پادیرا')).toBe('dkp-3814-9608617');
  });

  it('leaves a real accounting barcode untouched', async () => {
    bslFindOne.mockReturnValue(lean({ barcode: '001-2843366', variantId: '' }));

    expect(await barcodeForMarketplaceItem('basalaam', '1', 'پادیرا')).toBe('001-2843366');
    expect(dgkFindOne).not.toHaveBeenCalled();
  });
});
