import { describe, expect, it } from 'vitest';
import {
  computeDgkSellerStock,
  computeDgkSequentialStock,
  computeOtherMarketplaceStock,
  dgkRowReservation,
} from '@/services/sync/service-stock';

// Business rule: «موجودی اصلی» (base) 30 with 20 reserved on Digikala → global
// available 10. Snapp/Basalaam and non-reserved Digikala branches carry 10; only
// the Digikala branch that holds the reservation must read the full 30 (10 + 20).
describe('dgkRowReservation', () => {
  it('sums the site Digikala ledger and the seller-side hold', () => {
    expect(dgkRowReservation({ digikalaReservation: 20, sellerReservation: 0 })).toBe(20);
    expect(dgkRowReservation({ digikalaReservation: 18, sellerReservation: 2 })).toBe(20);
  });

  it('clamps missing/negative values to zero', () => {
    expect(dgkRowReservation({})).toBe(0);
    expect(dgkRowReservation({ digikalaReservation: -5, sellerReservation: undefined })).toBe(0);
  });

  it('rounds the combined reservation once at ledger precision', () => {
    expect(dgkRowReservation({ digikalaReservation: 0.1, sellerReservation: 0.2 })).toBe(0.3);
  });
});

describe('computeDgkSellerStock', () => {
  it('does not depend on vendor ordering when allocating shared holds', () => {
    expect(computeDgkSequentialStock(8, 0, 0)).toBe(8);
    expect(computeDgkSequentialStock(8, 1, 1)).toBe(7);
    expect(computeDgkSequentialStock(8, 0, 0)).toBe(8);
  });

  it('does not add the row reservation a second time', () => {
    expect(computeDgkSellerStock(30, 20, 20)).toBe(10);
  });

  it('subtracts Digikala holds from other marketplaces', () => {
    expect(computeOtherMarketplaceStock(30, 2)).toBe(28);
    expect(computeDgkSellerStock(30, 5, 2)).toBe(25);
    expect(computeDgkSellerStock(30, 5, 3)).toBe(25);
  });

  it('leaves a branch without a reservation at the plain available amount', () => {
    // no reservation → other platforms/branches stay at available
    expect(computeDgkSellerStock(10, 0, 0)).toBe(10);
  });

  it('never returns a negative number', () => {
    expect(computeDgkSellerStock(-3, -3, -3)).toBe(0);
    expect(computeDgkSellerStock(0, 0, 0)).toBe(0);
  });

  it('uses the same whole-unit endpoint for fractional site stock and reservations', () => {
    expect(computeDgkSellerStock(1.75, 1.5, 1.5)).toBe(0);
    expect(computeDgkSellerStock(1.999, 0.999, 0.999)).toBe(0);
  });
});
