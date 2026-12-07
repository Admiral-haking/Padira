import { describe, expect, it } from 'vitest';
import { applyQuantityConstraints, type CartLine } from '@/features/cart/cart-domain';

const line = (overrides: Partial<CartLine> = {}): CartLine => ({
  productId: 'p1',
  productSlug: 'p1',
  title: 'test',
  variantId: 'v1',
  sku: 'sku',
  priceModel: 'fixed',
  unitPriceBase: 100,
  ...overrides,
});

describe('cart domain module', () => {
  it('keeps discrete quantity integer and within existing bounds', () => {
    expect(
      applyQuantityConstraints(line({ qty: 3.9, minimumOrderQuantity: 2, maximumOrderQuantity: 3 }))
        .qty,
    ).toBe(3);
  });

  it('preserves measured quantity precision through the existing inventory helper', () => {
    expect(
      applyQuantityConstraints(
        line({ priceModel: 'per_unit', requestedQty: 1.23456, requestedUnit: 'kg' }),
      ).requestedQty,
    ).toBe(1.235);
  });
});
