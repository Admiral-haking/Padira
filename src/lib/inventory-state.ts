import type { InventoryModel } from '@/models/catalog/Product';

export type InventoryReservations = NonNullable<InventoryModel['reservations']>;
export type NormalizedInventoryReservations = Required<InventoryReservations>;
export type InventoryPriorityOrder = readonly string[];
export type InventoryReservationMap = Record<string, unknown>;
export type MongoExpression = Record<string, unknown> | string | number;

/**
 * Inventory is stored with millesimal precision. This is enough to represent
 * grams within a kilogram and millilitres within a litre while keeping Mongo
 * double arithmetic deterministic at every application boundary.
 *
 * Marketplace quantities are still normalized by their own adapters; this
 * precision belongs to the site's physical/reservation ledger.
 */
export const INVENTORY_DECIMAL_PLACES = 3;
export const INVENTORY_QUANTITY_SCALE = 10 ** INVENTORY_DECIMAL_PLACES;
export const INVENTORY_QUANTITY_EPSILON = 1 / INVENTORY_QUANTITY_SCALE / 2;

/** Countable units cannot be split; weight and volume units may use millesimals. */
export function isDiscreteInventoryTrackingUnit(value: unknown): boolean {
  return value === 'unit' || value === 'pair';
}

export function roundInventoryQuantity(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  const rounded =
    (Math.sign(parsed) || 1) *
    (Math.round((Math.abs(parsed) + Number.EPSILON) * INVENTORY_QUANTITY_SCALE) /
      INVENTORY_QUANTITY_SCALE);
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function normalizeInventoryQuantity(value: unknown): number {
  return Math.max(0, roundInventoryQuantity(value));
}

/** Marketplaces expose stock as whole sellable units; floor is conservative. */
export function toMarketplaceStockQuantity(value: unknown): number {
  return Math.floor(normalizeInventoryQuantity(value));
}

export function hasSupportedInventoryPrecision(value: unknown): boolean {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return false;
  return Math.abs(parsed - roundInventoryQuantity(parsed)) <= 1e-9;
}

export function hasValidInventoryPrecisionForTrackingUnit(
  value: unknown,
  trackingUnit: unknown,
): boolean {
  if (!hasSupportedInventoryPrecision(value)) return false;
  return !isDiscreteInventoryTrackingUnit(trackingUnit) || Number.isInteger(Number(value));
}

export function inventoryQuantitiesEqual(left: unknown, right: unknown): boolean {
  return (
    Math.abs(roundInventoryQuantity(left) - roundInventoryQuantity(right)) <=
    INVENTORY_QUANTITY_EPSILON
  );
}

export function normalizeInventoryReservationQuantity(value: unknown): number {
  return normalizeInventoryQuantity(value);
}

export function getInventoryReservations(
  inventory: Pick<InventoryModel, 'reservations'> | null | undefined,
): NormalizedInventoryReservations {
  return {
    site: normalizeInventoryReservationQuantity(inventory?.reservations?.site),
    digikala: normalizeInventoryReservationQuantity(inventory?.reservations?.digikala),
    snapp: normalizeInventoryReservationQuantity(inventory?.reservations?.snapp),
    basalaam: normalizeInventoryReservationQuantity(inventory?.reservations?.basalaam),
  };
}

export function getInventoryBaseQuantity(
  inventory: Pick<InventoryModel, 'baseQuantity' | 'quantity' | 'reservations'> | null | undefined,
): number {
  const base = Number(inventory?.baseQuantity);
  if (Number.isFinite(base) && base >= 0) return normalizeInventoryQuantity(base);
  const reservations = getInventoryReservations(inventory);
  return normalizeInventoryQuantity(
    Number(inventory?.quantity) +
      reservations.site +
      reservations.digikala +
      reservations.snapp +
      reservations.basalaam,
  );
}

function reservationTotalBeforeAccount(
  accountId: string,
  reservations: InventoryReservationMap,
  priorityOrder: InventoryPriorityOrder,
): number {
  const accountIndex = priorityOrder.indexOf(accountId);
  if (accountIndex < 0) return 0;
  return priorityOrder
    .slice(0, accountIndex)
    .reduce((total, id) => total + normalizeInventoryReservationQuantity(reservations[id]), 0);
}

/** Visible stock for an account after all higher-priority reservations. */
export function computeVisibleInventory(input: {
  totalQuantity: unknown;
  accountId: string;
  reservations?: InventoryReservationMap | null;
  priorityOrder: InventoryPriorityOrder;
}): number {
  const totalQuantity = normalizeInventoryQuantity(input.totalQuantity);
  const reservedBefore = reservationTotalBeforeAccount(
    input.accountId,
    input.reservations ?? {},
    input.priorityOrder,
  );
  return normalizeInventoryQuantity(totalQuantity - roundInventoryQuantity(reservedBefore));
}

/** Expected stock uses the same priority-aware visibility formula. */
export function computeExpectedInventory(input: {
  totalQuantity: unknown;
  accountId: string;
  reservations?: InventoryReservationMap | null;
  priorityOrder: InventoryPriorityOrder;
}): number {
  return computeVisibleInventory(input);
}

/** Mongo equivalent of the shared non-negative, rounded availability formula. */
export function computeExpectedInventoryMongoExpression(
  totalQuantity: MongoExpression,
  reservedQuantity: MongoExpression,
): Record<string, unknown> {
  return {
    $max: [
      {
        $round: [
          {
            $subtract: [{ $ifNull: [totalQuantity, 0] }, { $ifNull: [reservedQuantity, 0] }],
          },
          INVENTORY_DECIMAL_PLACES,
        ],
      },
      0,
    ],
  };
}

export function computeSellableQuantity(input: {
  baseQuantity: unknown;
  reservations?: Partial<InventoryReservations> | null | undefined;
}): number {
  const reservations = input.reservations ?? {};
  return computeExpectedInventory({
    totalQuantity: input.baseQuantity,
    accountId: '__sellable_total__',
    reservations,
    priorityOrder: [...Object.keys(reservations), '__sellable_total__'],
  });
}
