import { describe, expect, it } from 'vitest';

import { getServiceStockState, getSiteInventoryState } from '@/lib/inventory-comparison-state';

describe('inventory synchronization rules', () => {
  it('derives sellable stock from base stock minus all reservations', () => {
    const state = getSiteInventoryState({
      baseQuantity: 10,
      availableQuantity: 5,
      reservations: { site: 2, digikala: 1, snapp: 1, basalaam: 1 },
    });
    expect(state.expectedAvailableQuantity).toBe(5);
    expect(state.hasIssue).toBe(false);
  });

  it('flags over-reservation instead of allowing negative sellable stock', () => {
    const state = getSiteInventoryState({
      baseQuantity: 2,
      availableQuantity: 0,
      reservations: { digikala: 3 },
    });
    expect(state.overReservedBy).toBe(1);
    expect(state.hasIssue).toBe(true);
  });

  it('accepts the buffered marketplace quantity as synchronized', () => {
    const state = getServiceStockState({ quantity: 9, availableQuantity: 10, safetyBuffer: 1 });
    expect(state.mismatch).toBe(false);
  });

  it('flags a marketplace quantity outside accepted reservation states', () => {
    const state = getServiceStockState({
      quantity: 4,
      availableQuantity: 10,
      reservationQuantity: 2,
      safetyBuffer: 1,
    });
    expect(state.mismatch).toBe(true);
  });
});
