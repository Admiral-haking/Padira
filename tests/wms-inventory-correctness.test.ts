import { describe, expect, it } from 'vitest';
import {
  planReservationFromBalances,
  releasableReservationFilter,
  reservationCapacityFilter,
  shippableReservationFilter,
} from '@/services/wms/reservation-allocation';
import { evaluateWmsInventoryState } from '@/services/wms/reconcileService';
import { rollbackMovementIdempotencyKey } from '@/services/wms/inventoryEngine';

describe('WMS inventory correctness', () => {
  it('preserves supported decimal quantities in FEFO allocations', () => {
    const result = planReservationFromBalances(
      [
        {
          _id: 'first',
          binCode: 'A-01',
          quantity: 1.25,
          reservedQuantity: 0.5,
        },
        {
          _id: 'second',
          binCode: 'A-02',
          quantity: 2,
          reservedQuantity: 0,
        },
      ],
      1.5,
    );

    expect(result).toMatchObject({ fulfilled: true, shortfall: 0 });
    expect(result.plan.map(({ balanceId, take }) => ({ balanceId, take }))).toEqual([
      { balanceId: 'first', take: 0.75 },
      { balanceId: 'second', take: 0.75 },
    ]);
  });

  it('rejects silent precision loss beyond three decimals', () => {
    expect(() =>
      planReservationFromBalances(
        [{ _id: 'first', binCode: 'A-01', quantity: 1, reservedQuantity: 0 }],
        0.1234,
      ),
    ).toThrow('سه رقم اعشار');
  });

  it('uses atomic free-capacity and shipment predicates', () => {
    expect(reservationCapacityFilter('balance-1', 2.5)).toEqual({
      _id: 'balance-1',
      status: 'available',
      $expr: {
        $gte: [
          {
            $round: [
              {
                $subtract: [{ $ifNull: ['$quantity', 0] }, { $ifNull: ['$reservedQuantity', 0] }],
              },
              3,
            ],
          },
          2.5,
        ],
      },
    });
    expect(shippableReservationFilter('balance-1', 2.5)).toMatchObject({
      status: 'available',
      $expr: { $and: expect.any(Array) },
    });
    expect(releasableReservationFilter('balance-1', 2.5)).toEqual({
      _id: 'balance-1',
      $expr: {
        $gte: [{ $round: [{ $ifNull: ['$reservedQuantity', 0] }, 3] }, 2.5],
      },
    });
    expect(reservationCapacityFilter('balance-1', 0.2).$expr.$gte[0]).toHaveProperty('$round');
  });

  it('does not treat a healthy fully reserved variant as physical drift', () => {
    const state = evaluateWmsInventoryState(
      { onHandQuantity: 30, reservedQuantity: 20, freeBinQuantity: 10 },
      {
        baseQuantity: 30,
        quantity: 10,
        reservations: { site: 20, digikala: 0, snapp: 0, basalaam: 0 },
      },
    );

    expect(state.issues).toEqual({
      baseQuantityMismatch: false,
      siteReservationMismatch: false,
      freeBinQuantityMismatch: false,
      derivedAvailableMismatch: false,
      availableVsBinsMismatch: false,
    });
  });

  it('subtracts marketplace reservations after WMS free stock', () => {
    const state = evaluateWmsInventoryState(
      { onHandQuantity: 30, reservedQuantity: 5, freeBinQuantity: 25 },
      {
        baseQuantity: 30,
        quantity: 15,
        reservations: { site: 5, digikala: 10, snapp: 0, basalaam: 0 },
      },
    );

    expect(state.availableFromBins).toBe(15);
    expect(Object.values(state.issues).some(Boolean)).toBe(false);
  });

  it('builds a stable rollback key so repeated rollback cannot add stock twice', () => {
    expect(rollbackMovementIdempotencyKey('movement-123')).toBe(
      'wms-movement:movement-123:rollback',
    );
    expect(rollbackMovementIdempotencyKey('movement-123')).toBe(
      rollbackMovementIdempotencyKey('movement-123'),
    );
  });
});
