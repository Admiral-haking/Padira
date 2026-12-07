import { describe, expect, it } from 'vitest';

import {
  ACTIVE_ORDER_DUPLICATE_STOP_STREAK,
  nextActiveOrderDuplicateStreak,
} from '@/services/digikala/sync-active-orders';
import {
  DGK_HISTORY_SETTLED_STOP_STREAK,
  getDgkRestorePlan,
  hasDgkShipmentEvidence,
  nextDgkHistorySettledStreak,
  normalizeDgkHistoryOrderType,
  shouldSettleDgkFailedDeductionWithoutStock,
  isDgkRestoreWithoutDeductionError,
} from '@/services/digikala/sync-history-orders';
import { computeReservationAdjustedStock } from '@/services/sync/service-stock';
import { computeSellableQuantity } from '@/lib/inventory-state';

describe('Digikala active order sync', () => {
  it('does not stop after the first duplicate order', () => {
    let streak = 0;

    streak = nextActiveOrderDuplicateStreak(streak, true);

    expect(streak).toBe(1);
    expect(streak).toBeLessThan(ACTIVE_ORDER_DUPLICATE_STOP_STREAK);
  });

  it('resets duplicate streak after a new order is found', () => {
    let streak = 0;

    streak = nextActiveOrderDuplicateStreak(streak, true);
    streak = nextActiveOrderDuplicateStreak(streak, true);
    streak = nextActiveOrderDuplicateStreak(streak, false);

    expect(streak).toBe(0);
  });
});

describe('Digikala history inventory lifecycle', () => {
  const returnedSerial = (key = 'returned_to_warehouse') => ({
    return_to_warehouse_at: null,
    serial_status: { key },
  });

  it('does not deduct base stock before shipment evidence', () => {
    expect(hasDgkShipmentEvidence([{ serial_status: { key: 'confirmed' } }])).toBe(false);
    expect(hasDgkShipmentEvidence([{ serial_status: { key: 'shipped' } }])).toBe(true);
    expect(hasDgkShipmentEvidence([{ order_shipped_at: '2026-10-18T10:00:00Z' }])).toBe(true);
    expect(hasDgkShipmentEvidence([], 'confirmed')).toBe(false);
    expect(hasDgkShipmentEvidence([], 'delivered')).toBe(true);
    expect(hasDgkShipmentEvidence([], 'in_transit')).toBe(true);
  });

  /**
   * Digikala's history rows carry the real order key; its own example for a
   * completed row is `confirmed`, not `processed`. Comparing the raw key with
   * 'processed' skipped the stock decrement for confirmed orders entirely.
   */
  it('treats every non-return, non-cancel digest key as a sale', () => {
    expect(normalizeDgkHistoryOrderType('confirmed')).toBe('processed');
    expect(normalizeDgkHistoryOrderType('processed')).toBe('processed');
    expect(normalizeDgkHistoryOrderType('delivered')).toBe('processed');
    expect(normalizeDgkHistoryOrderType('returned')).toBe('returned');
    expect(normalizeDgkHistoryOrderType('partial_returned')).toBe('partial_returned');
    expect(normalizeDgkHistoryOrderType('partially_returned')).toBe('partial_returned');
    expect(normalizeDgkHistoryOrderType('canceled')).toBe('canceled');
    expect(normalizeDgkHistoryOrderType('CANCELLED')).toBe('canceled');
    expect(normalizeDgkHistoryOrderType(undefined)).toBe('processed');
  });

  it('plans no restore for a confirmed order', () => {
    const plan = getDgkRestorePlan({
      status: normalizeDgkHistoryOrderType('confirmed'),
      quantity: 3,
      serials: [],
      previouslyRestored: 0,
    });
    expect(plan.target).toBe(0);
    expect(plan.delta).toBe(0);
    expect(plan.nextStatus).toBe('processed');
  });

  it('does not stop before processing a late cancellation or return', () => {
    const old = new Date(Date.UTC(2026, 6, 1));
    const now = Date.UTC(2026, 7, 1);

    expect(
      nextDgkHistorySettledStreak({
        current: DGK_HISTORY_SETTLED_STOP_STREAK - 1,
        orderCreatedAt: old,
        unchangedAndSettled: false,
        now,
      }),
    ).toBe(0);
    expect(
      nextDgkHistorySettledStreak({
        current: DGK_HISTORY_SETTLED_STOP_STREAK - 1,
        orderCreatedAt: old,
        unchangedAndSettled: true,
        now,
      }),
    ).toBe(DGK_HISTORY_SETTLED_STOP_STREAK);
  });

  it('settles a canceled failed deduction without attempting a restore', () => {
    expect(
      shouldSettleDgkFailedDeductionWithoutStock({
        nextStatus: 'canceled',
        inventoryState: 'failed',
        inventoryProcessingOp: 'deduct',
      }),
    ).toBe(true);
    expect(
      shouldSettleDgkFailedDeductionWithoutStock({
        nextStatus: 'returned',
        inventoryState: 'failed',
        inventoryProcessingOp: 'deduct',
      }),
    ).toBe(true);
  });

  it('does not settle a failed restore or a still-processed order through that branch', () => {
    expect(
      shouldSettleDgkFailedDeductionWithoutStock({
        nextStatus: 'canceled',
        inventoryState: 'failed',
        inventoryProcessingOp: 'restore',
      }),
    ).toBe(false);
    expect(
      shouldSettleDgkFailedDeductionWithoutStock({
        nextStatus: 'processed',
        inventoryState: 'failed',
        inventoryProcessingOp: 'deduct',
      }),
    ).toBe(false);
  });

  it('recognizes a restore with no committed deduction as a quarantine case', () => {
    expect(
      isDgkRestoreWithoutDeductionError(
        new Error('marketplace_inventory_restore_without_deduction:operation-1'),
      ),
    ).toBe(true);
    expect(isDgkRestoreWithoutDeductionError(new Error('network timeout'))).toBe(false);
  });

  it('restores partial returns only from definitive cumulative serial evidence', () => {
    const first = getDgkRestorePlan({
      status: 'partial_returned',
      quantity: 3,
      serials: [returnedSerial(), returnedSerial('shipped'), returnedSerial('delivered')],
      previouslyRestored: 0,
    });
    expect(first).toMatchObject({
      target: 1,
      delta: 1,
      operationVersion: 'target-1',
      targetInventoryState: 'applied',
      nextStatus: 'processed',
    });

    const retry = getDgkRestorePlan({
      status: 'partial_returned',
      quantity: 3,
      serials: [returnedSerial()],
      previouslyRestored: 1,
    });
    expect(retry).toMatchObject({ target: 1, delta: 0, operationVersion: 'target-1' });

    const second = getDgkRestorePlan({
      status: 'partial_returned',
      quantity: 3,
      serials: [returnedSerial(), { return_to_warehouse_at: '2026-07-13T10:00:00Z' }],
      previouslyRestored: 1,
    });
    expect(second).toMatchObject({
      target: 2,
      delta: 1,
      operationVersion: 'target-2',
      targetInventoryState: 'applied',
      nextStatus: 'processed',
    });
  });

  it('does not count duplicate definitive serial evidence twice', () => {
    expect(
      getDgkRestorePlan({
        status: 'partial_returned',
        quantity: 3,
        serials: [
          { ...returnedSerial(), serial: 'serial-1' },
          { ...returnedSerial('return_completed'), serial: 'serial-1' },
        ],
      }),
    ).toMatchObject({ target: 1, delta: 1, operationVersion: 'target-1' });
  });

  it('never treats a returned status without definitive serial evidence as a full restore', () => {
    expect(
      getDgkRestorePlan({
        status: 'returned',
        quantity: 3,
        serials: [returnedSerial('shipped'), returnedSerial('delivered')],
      }),
    ).toMatchObject({
      target: 0,
      delta: 0,
      operationVersion: 'target-0',
      targetInventoryState: 'applied',
      nextStatus: 'processed',
    });
  });

  it('marks the line returned only after all units have definitive evidence', () => {
    expect(
      getDgkRestorePlan({
        status: 'returned',
        quantity: 2,
        serials: [returnedSerial(), returnedSerial('return_completed')],
        previouslyRestored: 1,
      }),
    ).toMatchObject({
      target: 2,
      delta: 1,
      operationVersion: 'target-2',
      targetInventoryState: 'reverted',
      nextStatus: 'returned',
    });
  });

  it('uses the canceled line quantity as the definitive restore target', () => {
    expect(
      getDgkRestorePlan({
        status: 'canceled',
        quantity: 4,
        serials: [],
        previouslyRestored: 1,
      }),
    ).toMatchObject({
      target: 4,
      delta: 3,
      operationVersion: 'target-4',
      targetInventoryState: 'reverted',
      nextStatus: 'canceled',
    });
  });
});

describe('Digikala reservation stock adjustment', () => {
  it('holds stock when reservation increases', () => {
    expect(computeReservationAdjustedStock(8, 3)).toBe(5);
  });

  it('releases stock when reservation decreases', () => {
    expect(computeReservationAdjustedStock(5, -2)).toBe(7);
  });

  it('does not go below zero', () => {
    expect(computeReservationAdjustedStock(1, 5)).toBe(0);
  });

  it('computes sellable stock from base inventory and channel reservations', () => {
    expect(
      computeSellableQuantity({
        baseQuantity: 25,
        reservations: {
          digikala: 6,
        },
      }),
    ).toBe(19);
  });

  it('subtracts reservations across all channels', () => {
    expect(
      computeSellableQuantity({
        baseQuantity: 25,
        reservations: {
          site: 2,
          digikala: 6,
          snapp: 1,
          basalaam: 3,
        },
      }),
    ).toBe(13);
  });
});
