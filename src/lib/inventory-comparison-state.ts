import {
  computeSellableQuantity,
  inventoryQuantitiesEqual,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
  toMarketplaceStockQuantity,
} from '@/lib/inventory-state';
import {
  applyMarketplaceSafetyBuffer,
  DEFAULT_MARKETPLACE_SAFETY_BUFFER,
  toMarketplaceListedStockQuantity,
} from '@/lib/marketplace-stock';

export type InventoryReservationBreakdown = {
  site?: unknown;
  digikala?: unknown;
  snapp?: unknown;
  basalaam?: unknown;
};

export type InventoryDiscrepancyClassification =
  | 'none'
  | 'real'
  | 'timing'
  | 'reservation'
  | 'sync_failure'
  | 'data_error'
  | 'manual_review';

/** Apply discrepancy suppressions in business-priority order. */
export function classifyInventoryDiscrepancy(input: {
  hasDifference: boolean;
  explainedByReservation?: boolean;
  syncInFlight?: boolean;
  withinGracePeriod?: boolean;
  maintenanceWindow?: boolean;
  knownPlatformDelay?: boolean;
  pendingOrder?: boolean;
  dataError?: boolean;
}): InventoryDiscrepancyClassification {
  if (!input.hasDifference) return 'none';
  if (input.dataError) return 'data_error';
  if (input.maintenanceWindow || input.knownPlatformDelay || input.pendingOrder) return 'timing';
  if (input.explainedByReservation) return 'reservation';
  if (input.syncInFlight || input.withinGracePeriod) return 'sync_failure';
  return 'real';
}

function toFiniteNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function toInventoryCount(value: unknown): number {
  return normalizeInventoryQuantity(value);
}

export function getSiteInventoryState(input: {
  baseQuantity: unknown;
  availableQuantity: unknown;
  reservations?: InventoryReservationBreakdown | null;
}) {
  const baseQuantity = toInventoryCount(input.baseQuantity);
  const availableQuantity = roundInventoryQuantity(toFiniteNumber(input.availableQuantity));
  const reservations = {
    site: toInventoryCount(input.reservations?.site),
    digikala: toInventoryCount(input.reservations?.digikala),
    snapp: toInventoryCount(input.reservations?.snapp),
    basalaam: toInventoryCount(input.reservations?.basalaam),
  };
  const reservedQuantity = roundInventoryQuantity(
    reservations.site + reservations.digikala + reservations.snapp + reservations.basalaam,
  );
  const expectedAvailableQuantity = computeSellableQuantity({
    baseQuantity,
    reservations,
  });
  const overReservedBy = normalizeInventoryQuantity(reservedQuantity - baseQuantity);
  const availableDelta = roundInventoryQuantity(availableQuantity - expectedAvailableQuantity);
  const hasQuantityMismatch = !inventoryQuantitiesEqual(
    availableQuantity,
    expectedAvailableQuantity,
  );
  const classification = classifyInventoryDiscrepancy({
    hasDifference: hasQuantityMismatch || overReservedBy > 0,
    dataError: overReservedBy > 0,
  });

  return {
    baseQuantity,
    availableQuantity,
    expectedAvailableQuantity,
    reservedQuantity,
    reservations,
    overReservedBy,
    availableDelta,
    isFullyReserved: baseQuantity > 0 && inventoryQuantitiesEqual(reservedQuantity, baseQuantity),
    hasQuantityMismatch,
    classification,
    hasIssue: overReservedBy > 0 || hasQuantityMismatch,
  };
}

export function getServiceStockState(input: {
  quantity: unknown;
  availableQuantity: unknown;
  reservationQuantity?: unknown;
  /** Read-only stock already held by the marketplace (e.g. Digikala warehouse). */
  marketplaceHeldQuantity?: unknown;
  /** Units the push withholds; defaults to the standard safety buffer. */
  safetyBuffer?: number;
}) {
  const quantity = roundInventoryQuantity(toFiniteNumber(input.quantity));
  const marketplaceHeldQuantity = toInventoryCount(input.marketplaceHeldQuantity);
  const availableQuantity = toMarketplaceStockQuantity(input.availableQuantity);
  const reservationQuantity = toInventoryCount(input.reservationQuantity);
  const effectiveQuantity = roundInventoryQuantity(quantity + marketplaceHeldQuantity);
  const effectiveAvailableQuantity = roundInventoryQuantity(
    availableQuantity + marketplaceHeldQuantity,
  );
  const listedQuantity = roundInventoryQuantity(
    toMarketplaceListedStockQuantity(availableQuantity, reservationQuantity, 0) +
      marketplaceHeldQuantity,
  );
  const reservedListedQuantity = roundInventoryQuantity(
    Math.max(0, effectiveAvailableQuantity - reservationQuantity),
  );
  // The outbound push withholds a safety buffer (see lib/marketplace-stock.ts), so
  // the buffered figures are equally correct states for a marketplace to be in.
  // Both are accepted rather than only the buffered one: otherwise every listing
  // written before the buffer existed would read as drift at once, and reconcile
  // would spend its budget — and the operator's alerts — on a non-problem. The
  // push converges them naturally.
  const safetyBuffer = input.safetyBuffer ?? DEFAULT_MARKETPLACE_SAFETY_BUFFER;
  const bufferedAvailableQuantity = roundInventoryQuantity(
    applyMarketplaceSafetyBuffer(availableQuantity, safetyBuffer) + marketplaceHeldQuantity,
  );
  const bufferedListedQuantity = roundInventoryQuantity(
    toMarketplaceListedStockQuantity(availableQuantity, reservationQuantity, safetyBuffer) +
      marketplaceHeldQuantity,
  );
  const acceptedQuantities =
    reservationQuantity > 0
      ? [
          effectiveAvailableQuantity,
          reservedListedQuantity,
          listedQuantity,
          bufferedAvailableQuantity,
          bufferedListedQuantity,
        ]
      : [effectiveAvailableQuantity, bufferedAvailableQuantity];
  const mismatch = !acceptedQuantities.some((expected) =>
    inventoryQuantitiesEqual(expected, effectiveQuantity),
  );
  const nearestExpectedQuantity = acceptedQuantities.reduce((nearest, expected) =>
    Math.abs(effectiveQuantity - expected) < Math.abs(effectiveQuantity - nearest)
      ? expected
      : nearest,
  );

  return {
    quantity,
    marketplaceHeldQuantity,
    effectiveQuantity,
    availableQuantity,
    effectiveAvailableQuantity,
    reservationQuantity,
    listedQuantity,
    reservedListedQuantity,
    acceptedQuantities,
    nearestExpectedQuantity,
    difference: roundInventoryQuantity(effectiveQuantity - nearestExpectedQuantity),
    mismatch,
  };
}

export function getDigikalaEffectiveReservation(input: {
  sellerReservation?: unknown;
  digikalaReservation?: unknown;
  activeOrderReservation?: unknown;
}) {
  const ledgerReservation =
    toInventoryCount(input.sellerReservation) + toInventoryCount(input.digikalaReservation);
  return Math.max(ledgerReservation, toInventoryCount(input.activeOrderReservation));
}
