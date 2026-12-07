import { describe, expect, it } from 'vitest';
import {
  buildDigikalaLinkPlan,
  buildBasalaamLinkPlan,
} from '../src/services/marketplace/product-creation/linkage-contract';

describe('marketplace product creation linkage', () => {
  it('plans Digikala linkage only for read-back verified variants', () => {
    const plan = buildDigikalaLinkPlan({
      sourceProductId: 'local-product',
      vendorId: 'vendor-a',
      remoteProductId: 123,
      sourceVariants: [{ id: 'local-variant', supplierCode: 'SITE-001' }],
      results: [
        {
          supplier_code: 'SITE-001',
          product_variant_id: 456,
          verified: true,
          expected: { stock: 2, priceRial: 1000000 },
        },
        {
          supplier_code: 'SITE-002',
          product_variant_id: 457,
          verified: false,
        },
      ],
    });

    expect(plan).toEqual([
      expect.objectContaining({
        productId: 'local-product',
        variantId: 'local-variant',
        dgkProductId: 123,
        dgkVariantId: 456,
        barcode: 'SITE-001',
        quantity: 2,
        price: 100000,
      }),
    ]);
  });

  it('maps Basalam variations by seller code and keeps unmatched rows out', () => {
    const plan = buildBasalaamLinkPlan({
      sourceProductId: 'local-product',
      vendorId: 'vendor-b',
      remoteProductId: 99,
      sourceVariants: [{ id: 'local-variant', supplierCode: 'SITE-001' }],
      readback: {
        variations: [
          { id: 77, sku: 'SITE-001', stock: 3, price: 900000 },
          { id: 78, sku: 'UNKNOWN', stock: 1, price: 500000 },
        ],
      },
    });

    expect(plan).toEqual([
      expect.objectContaining({
        productId: 'local-product',
        variantId: 'local-variant',
        bslProductId: 99,
        bslVariantId: 77,
        barcode: 'SITE-001',
        sku: 'SITE-001',
        quantity: 3,
        price: 90000,
      }),
    ]);
  });
});
