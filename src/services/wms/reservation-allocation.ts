import {
  hasSupportedInventoryPrecision,
  INVENTORY_DECIMAL_PLACES,
  INVENTORY_QUANTITY_EPSILON,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';

export type ReservableBalance = {
  _id: unknown;
  binCode: string;
  lotNo?: string | null;
  serialNo?: string | null;
  ownerCode?: string | null;
  quantity: number;
  reservedQuantity?: number | null;
  expiresAt?: Date | null;
};

export type ReservationAllocation = {
  balanceId: string;
  binCode: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  take: number;
  expiresAt?: Date;
};

export function normalizePositiveWmsQuantity(
  value: unknown,
  message = 'تعداد باید یک عدد مثبت باشد.',
) {
  const parsed = Number(value);
  const quantity = roundInventoryQuantity(parsed);
  if (!Number.isFinite(parsed) || quantity <= 0) throw new Error(message);
  if (!hasSupportedInventoryPrecision(parsed)) {
    throw new Error('تعداد حداکثر می‌تواند سه رقم اعشار داشته باشد.');
  }
  return quantity;
}

/**
 * Build a deterministic FEFO allocation from a snapshot. The actual reservation
 * must still use `reservationCapacityFilter` in a transaction; this function is
 * deliberately only the planning half of the operation.
 */
export function planReservationFromBalances(balances: ReservableBalance[], requested: number) {
  const quantity = normalizePositiveWmsQuantity(requested);
  const plan: ReservationAllocation[] = [];
  let remaining = quantity;

  for (const balance of balances) {
    if (remaining <= INVENTORY_QUANTITY_EPSILON) break;
    const onHand = normalizeInventoryQuantity(balance.quantity);
    const reserved = normalizeInventoryQuantity(balance.reservedQuantity);
    const free = normalizeInventoryQuantity(onHand - reserved);
    if (free <= 0) continue;

    const take = roundInventoryQuantity(Math.min(free, remaining));
    if (take <= 0) continue;
    plan.push({
      balanceId: String(balance._id),
      binCode: balance.binCode,
      lotNo: balance.lotNo ?? undefined,
      serialNo: balance.serialNo ?? undefined,
      ownerCode: balance.ownerCode ?? undefined,
      take,
      expiresAt: balance.expiresAt ?? undefined,
    });
    remaining = normalizeInventoryQuantity(remaining - take);
  }

  return {
    plan,
    fulfilled: remaining <= INVENTORY_QUANTITY_EPSILON,
    shortfall: remaining <= INVENTORY_QUANTITY_EPSILON ? 0 : remaining,
  };
}

/** Atomic predicate used while incrementing reservedQuantity. */
export function reservationCapacityFilter(balanceId: unknown, take: number) {
  const quantity = normalizePositiveWmsQuantity(take);
  return {
    _id: balanceId,
    status: 'available' as const,
    $expr: {
      $gte: [
        {
          $round: [
            {
              $subtract: [{ $ifNull: ['$quantity', 0] }, { $ifNull: ['$reservedQuantity', 0] }],
            },
            INVENTORY_DECIMAL_PLACES,
          ],
        },
        quantity,
      ],
    },
  };
}

/** Atomic predicate used before releasing an allocation. */
export function releasableReservationFilter(balanceId: unknown, take: number) {
  const quantity = normalizePositiveWmsQuantity(take);
  return {
    _id: balanceId,
    $expr: {
      $gte: [
        { $round: [{ $ifNull: ['$reservedQuantity', 0] }, INVENTORY_DECIMAL_PLACES] },
        quantity,
      ],
    },
  };
}

/** Atomic predicate used before consuming an allocation as a shipment. */
export function shippableReservationFilter(balanceId: unknown, take: number) {
  const quantity = normalizePositiveWmsQuantity(take);
  return {
    _id: balanceId,
    status: 'available' as const,
    $expr: {
      $and: [
        {
          $gte: [
            { $round: [{ $ifNull: ['$reservedQuantity', 0] }, INVENTORY_DECIMAL_PLACES] },
            quantity,
          ],
        },
        {
          $gte: [{ $round: [{ $ifNull: ['$quantity', 0] }, INVENTORY_DECIMAL_PLACES] }, quantity],
        },
      ],
    },
  };
}
