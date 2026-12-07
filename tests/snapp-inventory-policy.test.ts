import { describe, expect, it } from 'vitest';
import {
  buildSnappReservationReconciliationPlan,
  planSnappInventoryTransition,
  validateSnappManualReturnQuantity,
} from '@/services/snapp/inventory-policy';

describe('Snapp inventory policy', () => {
  it('deducts a confirmed line immediately without creating a reservation', () => {
    expect(
      planSnappInventoryTransition({
        inventoryState: 'pending',
        storedQuantity: 0,
        effectiveQuantity: 2,
      }),
    ).toEqual({
      action: 'deduct',
      deductionQuantity: 2,
      releaseReservationQuantity: 0,
      targetInventoryState: 'applied',
      movementType: 'snapshop_order_confirmed_deduction',
      autoRestore: false,
    });
  });

  it('deducts a legacy reserved line and clears only its old reservation', () => {
    expect(
      planSnappInventoryTransition({
        inventoryState: 'reserved',
        storedQuantity: 2,
        effectiveQuantity: 2,
      }),
    ).toEqual({
      action: 'deduct',
      deductionQuantity: 2,
      releaseReservationQuantity: 2,
      targetInventoryState: 'applied',
      movementType: 'snapshop_order_confirmed_deduction',
      autoRestore: false,
    });
  });

  it('does not restore stock when a deducted line is later canceled', () => {
    expect(
      planSnappInventoryTransition({
        inventoryState: 'applied',
        storedQuantity: 2,
        effectiveQuantity: 0,
      }),
    ).toEqual({
      action: 'settled',
      deductionQuantity: 0,
      releaseReservationQuantity: 0,
      targetInventoryState: 'canceled',
      autoRestore: false,
      reason: 'cancellation_does_not_auto_restore',
    });
  });

  it('clears a legacy reservation when its line is canceled before deduction', () => {
    expect(
      planSnappInventoryTransition({
        inventoryState: 'reserved',
        storedQuantity: 2,
        effectiveQuantity: 0,
      }),
    ).toEqual({
      action: 'clear_legacy_reservation',
      deductionQuantity: 0,
      releaseReservationQuantity: 2,
      targetInventoryState: 'canceled',
      movementType: 'snapshop_legacy_reservation_clear',
      autoRestore: false,
    });
  });

  it('makes the reservation reconciliation plan idempotent and explicit', () => {
    expect(
      buildSnappReservationReconciliationPlan({
        inventoryState: 'reserved',
        quantity: 3,
        hasDeduction: false,
        hasVariantMapping: true,
      }),
    ).toEqual({ action: 'deduct_and_clear', quantity: 3 });
    expect(
      buildSnappReservationReconciliationPlan({
        inventoryState: 'reserved',
        quantity: 3,
        hasDeduction: true,
        hasVariantMapping: true,
      }),
    ).toEqual({ action: 'clear_only', quantity: 3 });
    expect(
      buildSnappReservationReconciliationPlan({
        inventoryState: 'reserved',
        quantity: 3,
        hasDeduction: false,
        hasVariantMapping: false,
      }),
    ).toEqual({ action: 'blocked', quantity: 0, reason: 'missing_variant_mapping' });
  });

  it('allows full or bounded partial admin returns but rejects over-return', () => {
    expect(
      validateSnappManualReturnQuantity({ requestedQuantity: undefined, outstandingQuantity: 3 }),
    ).toBe(3);
    expect(
      validateSnappManualReturnQuantity({ requestedQuantity: 1, outstandingQuantity: 3 }),
    ).toBe(1);
    expect(() =>
      validateSnappManualReturnQuantity({ requestedQuantity: 4, outstandingQuantity: 3 }),
    ).toThrow('snapp_manual_return_exceeds_outstanding');
  });
});
