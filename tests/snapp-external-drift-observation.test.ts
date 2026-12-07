import { describe, expect, it } from 'vitest';

import { buildSnappExternalDriftObservation } from '@/services/snapp/external-drift';

describe('Snapp external drift observation', () => {
  it('separates an inventory mismatch from a price mismatch without authorizing mutation', () => {
    expect(
      buildSnappExternalDriftObservation({
        vendorId: 'vendor-1',
        storeId: 'store-1',
        sku: 'SKU-1',
        expectedStock: 0,
        observedStock: 1,
        expectedPrice: 59_950_000,
        observedPrice: 51_540_000,
      }),
    ).toEqual({
      vendorId: 'vendor-1',
      storeId: 'store-1',
      sku: 'SKU-1',
      fields: ['stock', 'price'],
      labels: ['stock_mismatch', 'price_mismatch'],
      expected: { stock: 0, price: 59_950_000 },
      observed: { stock: 1, price: 51_540_000 },
      mutationMode: 'observe',
    });
  });

  it('returns no drift for equal provider and site values', () => {
    expect(
      buildSnappExternalDriftObservation({
        vendorId: 'vendor-1',
        storeId: 'store-1',
        sku: 'SKU-1',
        expectedStock: 2,
        observedStock: 2,
        expectedPrice: 100,
        observedPrice: 100,
      }),
    ).toBeNull();
  });

  it('does not invent a mismatch when the site expectation is unavailable', () => {
    expect(
      buildSnappExternalDriftObservation({
        vendorId: 'vendor-1',
        storeId: 'store-1',
        sku: 'SKU-1',
        observedStock: 2,
        observedPrice: 100,
      }),
    ).toBeNull();
  });
});
