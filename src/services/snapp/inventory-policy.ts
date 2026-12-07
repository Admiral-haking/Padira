export const SNAPP_CONFIRMED_DEDUCTION_MOVEMENT = 'snapshop_order_confirmed_deduction' as const;
export const SNAPP_LEGACY_RESERVATION_CLEAR_MOVEMENT = 'snapshop_legacy_reservation_clear' as const;
export const SNAPP_MANUAL_RETURN_MOVEMENT = 'admin_manual_snapshop_return' as const;

type SnpInventoryState =
  | 'pending'
  | 'reserved'
  | 'processing'
  | 'applied'
  | 'failed'
  | 'canceled'
  | string
  | undefined;

export type SnpInventoryTransitionPlan =
  | {
      action: 'deduct';
      deductionQuantity: number;
      releaseReservationQuantity: number;
      targetInventoryState: 'applied';
      movementType: typeof SNAPP_CONFIRMED_DEDUCTION_MOVEMENT;
      autoRestore: false;
    }
  | {
      action: 'clear_legacy_reservation';
      deductionQuantity: 0;
      releaseReservationQuantity: number;
      targetInventoryState: 'canceled';
      movementType: typeof SNAPP_LEGACY_RESERVATION_CLEAR_MOVEMENT;
      autoRestore: false;
    }
  | {
      action: 'settled';
      deductionQuantity: 0;
      releaseReservationQuantity: 0;
      targetInventoryState: 'applied' | 'canceled';
      autoRestore: false;
      reason: 'already_deducted' | 'already_canceled' | 'cancellation_does_not_auto_restore';
    };

function positiveQuantity(value: unknown): number {
  const quantity = Number(value);
  return Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
}

/**
 * SnapShop confirmation is a sale event, not a reservation event. A legacy
 * reservation may still exist from older code and is cleared after the sale
 * is deducted. Cancellation never restores stock automatically.
 */
export function planSnappInventoryTransition(input: {
  inventoryState?: SnpInventoryState;
  storedQuantity: number;
  effectiveQuantity: number;
}): SnpInventoryTransitionPlan {
  const storedQuantity = positiveQuantity(input.storedQuantity);
  const effectiveQuantity = positiveQuantity(input.effectiveQuantity);

  if (
    effectiveQuantity > 0 &&
    input.inventoryState !== 'applied' &&
    input.inventoryState !== 'canceled'
  ) {
    return {
      action: 'deduct',
      deductionQuantity: effectiveQuantity,
      releaseReservationQuantity: input.inventoryState === 'reserved' ? storedQuantity : 0,
      targetInventoryState: 'applied',
      movementType: SNAPP_CONFIRMED_DEDUCTION_MOVEMENT,
      autoRestore: false,
    };
  }

  if (effectiveQuantity === 0 && input.inventoryState === 'reserved' && storedQuantity > 0) {
    return {
      action: 'clear_legacy_reservation',
      deductionQuantity: 0,
      releaseReservationQuantity: storedQuantity,
      targetInventoryState: 'canceled',
      movementType: SNAPP_LEGACY_RESERVATION_CLEAR_MOVEMENT,
      autoRestore: false,
    };
  }

  if (effectiveQuantity === 0 && input.inventoryState === 'applied') {
    return {
      action: 'settled',
      deductionQuantity: 0,
      releaseReservationQuantity: 0,
      targetInventoryState: 'canceled',
      autoRestore: false,
      reason: 'cancellation_does_not_auto_restore',
    };
  }

  if (effectiveQuantity === 0) {
    return {
      action: 'settled',
      deductionQuantity: 0,
      releaseReservationQuantity: 0,
      targetInventoryState: 'canceled',
      autoRestore: false,
      reason: 'cancellation_does_not_auto_restore',
    };
  }

  if (input.inventoryState === 'canceled') {
    return {
      action: 'settled',
      deductionQuantity: 0,
      releaseReservationQuantity: 0,
      targetInventoryState: 'canceled',
      autoRestore: false,
      reason: 'already_canceled',
    };
  }

  return {
    action: 'settled',
    deductionQuantity: 0,
    releaseReservationQuantity: 0,
    targetInventoryState: 'applied',
    autoRestore: false,
    reason: 'already_deducted',
  };
}

export function buildSnappReservationReconciliationPlan(input: {
  inventoryState?: SnpInventoryState;
  quantity: number;
  hasDeduction: boolean;
  hasVariantMapping: boolean;
}):
  | { action: 'deduct_and_clear'; quantity: number }
  | { action: 'clear_only'; quantity: number }
  | { action: 'blocked'; quantity: 0; reason: 'missing_variant_mapping' | 'not_reserved' } {
  const quantity = positiveQuantity(input.quantity);
  if (input.inventoryState !== 'reserved') {
    return { action: 'blocked', quantity: 0, reason: 'not_reserved' };
  }
  if (!quantity || !input.hasVariantMapping) {
    return { action: 'blocked', quantity: 0, reason: 'missing_variant_mapping' };
  }
  return input.hasDeduction
    ? { action: 'clear_only', quantity }
    : { action: 'deduct_and_clear', quantity };
}

export function validateSnappManualReturnQuantity(input: {
  requestedQuantity?: number;
  outstandingQuantity: number;
}): number {
  const outstandingQuantity = positiveQuantity(input.outstandingQuantity);
  const requestedQuantity =
    input.requestedQuantity === undefined ? outstandingQuantity : Number(input.requestedQuantity);
  if (!Number.isFinite(requestedQuantity) || requestedQuantity <= 0) {
    throw new Error('snapp_manual_return_quantity_invalid');
  }
  if (requestedQuantity > outstandingQuantity) {
    throw new Error('snapp_manual_return_exceeds_outstanding');
  }
  return requestedQuantity;
}
