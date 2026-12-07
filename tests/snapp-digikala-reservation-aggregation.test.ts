import { describe, expect, it } from 'vitest';
import { aggregateDigikalaReservations } from '@/services/snapp/sync-stock';

describe('Snapp Digikala reservation aggregation', () => {
  it('counts a shared reservation once across seller rows', () => {
    expect(
      aggregateDigikalaReservations([
        { digikalaReservation: 2, sellerReservation: 0 },
        { digikalaReservation: 2, sellerReservation: 0 },
        { digikalaReservation: 2, sellerReservation: 0 },
      ]),
    ).toBe(2);
  });

  it('adds independent seller reservations to the shared hold', () => {
    expect(
      aggregateDigikalaReservations([
        { digikalaReservation: 2, sellerReservation: 1 },
        { digikalaReservation: 2, sellerReservation: 3 },
      ]),
    ).toBe(6);
  });
});
