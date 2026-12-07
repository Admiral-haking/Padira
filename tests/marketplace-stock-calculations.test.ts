import { describe, expect, it } from 'vitest';
import {
  applyMarketplaceSafetyBuffer,
  toMarketplaceListedStockQuantity,
} from '@/lib/marketplace-stock';
import { computeSellableQuantity } from '@/lib/inventory-state';

describe('marketplace stock calculations', () => {
  it('clamps the marketplace safety buffer at zero', () => {
    expect(applyMarketplaceSafetyBuffer(3, 0)).toBe(3);
    expect(applyMarketplaceSafetyBuffer(3, 2)).toBe(1);
    expect(applyMarketplaceSafetyBuffer(3, 10)).toBe(0);
    expect(applyMarketplaceSafetyBuffer(-3, 1)).toBe(0);
  });

  it('ignores invalid safety-buffer values instead of producing NaN', () => {
    expect(applyMarketplaceSafetyBuffer(5, Number.NaN)).toBe(5);
    expect(applyMarketplaceSafetyBuffer(5, Number.POSITIVE_INFINITY)).toBe(5);
  });

  it('adds only the marketplace reservation to a listed quantity', () => {
    expect(toMarketplaceListedStockQuantity(8, 2)).toBe(10);
    expect(toMarketplaceListedStockQuantity(8, 2, 1)).toBe(9);
    expect(toMarketplaceListedStockQuantity(0, 5)).toBe(5);
  });

  it('never returns a negative sellable quantity when reservations exceed stock', () => {
    expect(
      computeSellableQuantity({
        baseQuantity: 2,
        reservations: { site: 1, digikala: 2, snapp: 0, basalaam: 0 },
      }),
    ).toBe(0);
  });

  it('counts every reservation source once', () => {
    expect(
      computeSellableQuantity({
        baseQuantity: 10,
        reservations: { site: 1, digikala: 2, snapp: 3, basalaam: 1 },
      }),
    ).toBe(3);
  });
});
