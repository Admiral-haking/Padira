import {
  INVENTORY_DECIMAL_PLACES,
  normalizeInventoryReservationQuantity,
  toMarketplaceStockQuantity,
} from '@/lib/inventory-state';

/**
 * Units held back from marketplaces so the site and a marketplace can avoid
 * selling the same last unit.
 *
 * Syncing faster shrinks the race window but cannot close it: between the moment
 * the site sells its last unit and the moment Digikala acknowledges the new
 * quantity, Digikala is still willing to sell it. A site can opt into withholding
 * units from external channels with `marketplaceStockBuffer`; the default keeps
 * marketplace stock equal to the operator-entered sellable stock.
 *
 * The site itself keeps selling from the full available quantity; the buffer
 * applies only to what is advertised outward.
 */
// Exact site stock is the default; a safety hold remains opt-in in settings.
export const DEFAULT_MARKETPLACE_SAFETY_BUFFER = 0;

/** `available − buffer`, clamped at zero and floored to whole units. */
export function applyMarketplaceSafetyBuffer(
  availableQuantity: unknown,
  buffer: number = DEFAULT_MARKETPLACE_SAFETY_BUFFER,
): number {
  const safeBuffer = Number.isFinite(buffer) ? Math.max(0, Math.floor(buffer)) : 0;
  return Math.max(0, toMarketplaceStockQuantity(availableQuantity) - safeBuffer);
}

/**
 * Quantity that an integer-only marketplace may list while its own reservation
 * is still visible. Both accepted states stay whole-number values: available,
 * or available plus the conservative whole-unit reservation add-back.
 *
 * `buffer` defaults to the global policy value. With the default configuration
 * this stays the pure, un-withheld figure and keeps exact parity with
 * {@link marketplaceListedStockMongoExpression} (drift detection runs the same
 * arithmetic in both places). Stores that configure a positive buffer apply it
 * explicitly at the outbound push and comparison accepted-state set.
 *
 * When a buffer IS passed it comes off the AVAILABLE part only: a marketplace's
 * own reservation is stock it already committed to its customers, so withholding
 * that would under-report and orphan real orders.
 */
export function toMarketplaceListedStockQuantity(
  availableQuantity: unknown,
  reservationQuantity: unknown,
  buffer = 0,
): number {
  return toMarketplaceStockQuantity(
    applyMarketplaceSafetyBuffer(availableQuantity, buffer) +
      normalizeInventoryReservationQuantity(reservationQuantity),
  );
}

/** Mongo equivalent of `toMarketplaceStockQuantity`. */
export function marketplaceStockMongoExpression(valueExpression: unknown) {
  return {
    $floor: {
      $max: [{ $round: [{ $ifNull: [valueExpression, 0] }, INVENTORY_DECIMAL_PLACES] }, 0],
    },
  };
}

/** Mongo equivalent of `applyMarketplaceSafetyBuffer`. */
export function marketplaceBufferedStockMongoExpression(
  availableExpression: unknown,
  buffer: number = DEFAULT_MARKETPLACE_SAFETY_BUFFER,
) {
  const safeBuffer = Number.isFinite(buffer) ? Math.max(0, Math.floor(buffer)) : 0;
  const available = marketplaceStockMongoExpression(availableExpression);
  if (safeBuffer === 0) return available;
  return { $max: [{ $subtract: [available, safeBuffer] }, 0] };
}

/**
 * Mongo twin of {@link getServiceStockState}'s `acceptedQuantities`: every value
 * a marketplace may legitimately be sitting at.
 *
 * Drift detection runs in three places (the reconcile sweep, the variants-page
 * filter, the comparison report) and each one used to hard-code its own idea of
 * "expected". They disagreed the moment a safety buffer was configured: the push
 * sends `available − buffer` while the detectors only accepted `available`, so
 * EVERY linked variant read as drift forever and the reconcile budget was spent
 * re-pushing non-problems. Deriving all three from this one list keeps them in
 * step. With the default buffer of 0 the buffered entries collapse onto the
 * plain ones, so this is a no-op until a store opts in.
 */
export function marketplaceAcceptedStockExpressions(
  availableExpression: unknown,
  reservationExpressions: unknown[] = [],
  buffer: number = DEFAULT_MARKETPLACE_SAFETY_BUFFER,
): unknown[] {
  const safeBuffer = Number.isFinite(buffer) ? Math.max(0, Math.floor(buffer)) : 0;
  const available = marketplaceStockMongoExpression(availableExpression);
  const accepted: unknown[] = [available];
  const buffered =
    safeBuffer > 0
      ? marketplaceBufferedStockMongoExpression(availableExpression, safeBuffer)
      : null;
  if (buffered) accepted.push(buffered);
  if (reservationExpressions.length) {
    // A marketplace may report the reservation as already consumed from its
    // visible quantity. That is the same valid state as keeping it listed or
    // adding it back, so accept all three representations.
    accepted.push(
      marketplaceReservedStockMongoExpression(availableExpression, reservationExpressions),
    );
    accepted.push(
      marketplaceListedStockMongoExpression(availableExpression, reservationExpressions),
    );
    if (buffered) {
      accepted.push(marketplaceListedStockMongoExpression(buffered, reservationExpressions));
    }
  }
  return accepted;
}

function marketplaceReservedStockMongoExpression(
  availableExpression: unknown,
  reservationExpressions: unknown[],
) {
  const reservations = reservationExpressions.map((expression) => ({
    $max: [{ $ifNull: [expression, 0] }, 0],
  }));
  return {
    $floor: {
      $max: [
        {
          $round: [
            {
              $subtract: [
                marketplaceStockMongoExpression(availableExpression),
                { $add: reservations },
              ],
            },
            INVENTORY_DECIMAL_PLACES,
          ],
        },
        0,
      ],
    },
  };
}

/** True when `actualExpression` matches none of the accepted states above. */
export function marketplaceStockMismatchMongoExpression(input: {
  actualExpression: unknown;
  availableExpression: unknown;
  reservationExpressions?: unknown[];
  buffer?: number;
}) {
  return {
    $not: [
      {
        $in: [
          input.actualExpression,
          marketplaceAcceptedStockExpressions(
            input.availableExpression,
            input.reservationExpressions ?? [],
            input.buffer,
          ),
        ],
      },
    ],
  };
}

/**
 * Mongo equivalent of `toMarketplaceListedStockQuantity`. Reservation inputs
 * are kept separate so every upstream hold is independently clamped at zero.
 */
export function marketplaceListedStockMongoExpression(
  availableExpression: unknown,
  reservationExpressions: unknown[],
) {
  return {
    $floor: {
      $max: [
        {
          $round: [
            {
              $add: [
                marketplaceStockMongoExpression(availableExpression),
                ...reservationExpressions.map((expression) => ({
                  $max: [{ $ifNull: [expression, 0] }, 0],
                })),
              ],
            },
            INVENTORY_DECIMAL_PLACES,
          ],
        },
        0,
      ],
    },
  };
}
