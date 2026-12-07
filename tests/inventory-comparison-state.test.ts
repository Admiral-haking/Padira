import { describe, expect, it } from 'vitest';

import {
  classifyInventoryDiscrepancy,
  getDigikalaEffectiveReservation,
  getServiceStockState,
  getSiteInventoryState,
} from '@/lib/inventory-comparison-state';
import { aggregateDigikalaReservationsForStock } from '@/services/sync/service-stock';

describe('inventory discrepancy classification', () => {
  it('suppresses known timing and reservation explanations before real drift', () => {
    expect(classifyInventoryDiscrepancy({ hasDifference: false })).toBe('none');
    expect(classifyInventoryDiscrepancy({ hasDifference: true, pendingOrder: true })).toBe(
      'timing',
    );
    expect(
      classifyInventoryDiscrepancy({ hasDifference: true, explainedByReservation: true }),
    ).toBe('reservation');
    expect(classifyInventoryDiscrepancy({ hasDifference: true, dataError: true })).toBe(
      'data_error',
    );
    expect(classifyInventoryDiscrepancy({ hasDifference: true })).toBe('real');
  });
});

describe('inventory comparison site state', () => {
  it('shows base, total reservations and derived remaining stock separately', () => {
    const state = getSiteInventoryState({
      baseQuantity: 30,
      availableQuantity: 10,
      reservations: { digikala: 18, site: 2 },
    });

    expect(state).toMatchObject({
      baseQuantity: 30,
      reservedQuantity: 20,
      expectedAvailableQuantity: 10,
      availableQuantity: 10,
      hasIssue: false,
    });
  });

  it('distinguishes a healthy fully-reserved state from over-reservation', () => {
    const fullyReserved = getSiteInventoryState({
      baseQuantity: 20,
      availableQuantity: 0,
      reservations: { digikala: 20 },
    });
    const overReserved = getSiteInventoryState({
      baseQuantity: 10,
      availableQuantity: 0,
      reservations: { digikala: 12 },
    });

    expect(fullyReserved.isFullyReserved).toBe(true);
    expect(fullyReserved.hasIssue).toBe(false);
    expect(overReserved.isFullyReserved).toBe(false);
    expect(overReserved.overReservedBy).toBe(2);
    expect(overReserved.hasIssue).toBe(true);
  });

  it('detects a stored sellable quantity that disagrees with the formula', () => {
    const state = getSiteInventoryState({
      baseQuantity: 30,
      availableQuantity: 25,
      reservations: { digikala: 10 },
    });

    expect(state.expectedAvailableQuantity).toBe(20);
    expect(state.availableDelta).toBe(5);
    expect(state.hasQuantityMismatch).toBe(true);
    expect(state.hasIssue).toBe(true);
  });

  it('clamps malformed negative reservations consistently', () => {
    const state = getSiteInventoryState({
      baseQuantity: 10,
      availableQuantity: 10,
      reservations: { digikala: -4 },
    });

    expect(state.reservedQuantity).toBe(0);
    expect(state.hasIssue).toBe(false);
  });

  it('preserves fractional inventory and rounds it to millesimal precision', () => {
    const state = getSiteInventoryState({
      baseQuantity: 2.5,
      availableQuantity: 1.75,
      reservations: { site: 0.5, digikala: 0.25 },
    });

    expect(state).toMatchObject({
      baseQuantity: 2.5,
      reservedQuantity: 0.75,
      expectedAvailableQuantity: 1.75,
      availableQuantity: 1.75,
      hasIssue: false,
    });
  });

  it('does not report floating-point noise as an inventory mismatch', () => {
    const state = getSiteInventoryState({
      baseQuantity: 0.3,
      availableQuantity: 0.2,
      reservations: { site: 0.1 },
    });

    expect(state.availableDelta).toBe(0);
    expect(state.hasQuantityMismatch).toBe(false);
  });
});

describe('inventory comparison Digikala state', () => {
  it('counts shared Digikala reservation once when pushing other marketplaces', () => {
    expect(
      aggregateDigikalaReservationsForStock([
        { digikalaReservation: 2, sellerReservation: 0 },
        { digikalaReservation: 2, sellerReservation: 1 },
        { digikalaReservation: 2, sellerReservation: 3 },
      ]),
    ).toBe(6);
  });

  it('accepts only the two reservation endpoints', () => {
    expect(
      getServiceStockState({ quantity: 10, availableQuantity: 10, reservationQuantity: 20 })
        .mismatch,
    ).toBe(false);
    expect(
      getServiceStockState({ quantity: 30, availableQuantity: 10, reservationQuantity: 20 })
        .mismatch,
    ).toBe(false);
    expect(
      getServiceStockState({ quantity: 20, availableQuantity: 10, reservationQuantity: 20 })
        .mismatch,
    ).toBe(true);
  });

  it('measures a mismatch from the nearest accepted endpoint', () => {
    const shortage = getServiceStockState({
      quantity: 5,
      availableQuantity: 10,
      reservationQuantity: 20,
    });
    const surplus = getServiceStockState({
      quantity: 35,
      availableQuantity: 10,
      reservationQuantity: 20,
    });

    // The default buffer is 0 (opt-in per store), so the accepted endpoints are
    // the pure available/listed pair and the nearest one to a shortage is 10.
    expect(shortage.nearestExpectedQuantity).toBe(10);
    expect(shortage.difference).toBe(-5);
    expect(surplus.nearestExpectedQuantity).toBe(30);
    expect(surplus.difference).toBe(5);
  });

  it('accepts the buffered endpoints when a store opts into a safety buffer', () => {
    const shortage = getServiceStockState({
      quantity: 5,
      availableQuantity: 10,
      reservationQuantity: 20,
      safetyBuffer: 1,
    });

    // With a withheld unit the buffered endpoints (available/listed minus the
    // buffer) are accepted too, so the nearest endpoint to a shortage is 9.
    expect(shortage.nearestExpectedQuantity).toBe(9);
    expect(shortage.difference).toBe(-4);
  });

  it('keeps reservation-adjusted marketplace endpoints integer-conservative', () => {
    const state = getServiceStockState({
      quantity: 2,
      availableQuantity: 1.25,
      reservationQuantity: 1.5,
    });

    expect(state.mismatch).toBe(false);
    expect(state.availableQuantity).toBe(1);
    // listedQuantity stays the pure, un-withheld figure so it keeps parity with
    // the Mongo expression. With the default zero buffer the appended buffered
    // endpoints collapse onto the same pair.
    expect(state.listedQuantity).toBe(2);
    expect(state.acceptedQuantities).toEqual([1, 0, 2, 1, 2]);
    expect(
      getServiceStockState({
        quantity: 2,
        availableQuantity: 1.25,
        reservationQuantity: 1.5,
        safetyBuffer: 1,
      }).acceptedQuantities,
    ).toEqual([1, 0, 2, 0, 1]);

    expect(
      getServiceStockState({
        quantity: 2.5,
        availableQuantity: 1.25,
        reservationQuantity: 1.5,
      }).mismatch,
    ).toBe(true);
  });

  it('uses pending Digikala orders when they explain a newer reservation', () => {
    const reservation = getDigikalaEffectiveReservation({
      sellerReservation: 0,
      digikalaReservation: 0,
      activeOrderReservation: 2,
    });

    expect(reservation).toBe(2);
    expect(
      getServiceStockState({
        quantity: 12,
        availableQuantity: 10,
        reservationQuantity: reservation,
      }).mismatch,
    ).toBe(false);
  });

  it('includes Digikala warehouse stock in the effective service calculation', () => {
    const state = getServiceStockState({
      quantity: 10,
      availableQuantity: 10,
      marketplaceHeldQuantity: 4,
      reservationQuantity: 2,
    });

    expect(state.effectiveQuantity).toBe(14);
    expect(state.effectiveAvailableQuantity).toBe(14);
    expect(state.listedQuantity).toBe(16);
    // With the default zero buffer the buffered endpoints equal the pure pair.
    expect(state.acceptedQuantities).toEqual([14, 12, 16, 14, 16]);
    expect(state.mismatch).toBe(false);
    // A store that withholds a unit also accepts 13/15 while the push converges.
    expect(
      getServiceStockState({
        quantity: 10,
        availableQuantity: 10,
        marketplaceHeldQuantity: 4,
        reservationQuantity: 2,
        safetyBuffer: 1,
      }).acceptedQuantities,
    ).toEqual([14, 12, 16, 13, 15]);
  });
});
