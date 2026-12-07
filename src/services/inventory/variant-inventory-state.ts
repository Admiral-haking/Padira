import { Types, type ClientSession } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
  hasSupportedInventoryPrecision,
  INVENTORY_DECIMAL_PLACES,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';

function toObjectId(value: unknown) {
  if (value instanceof Types.ObjectId) return value;
  return new Types.ObjectId(String(value));
}

function normalizeDelta(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error('invalid_inventory_delta');
  const normalized = roundInventoryQuantity(parsed);
  if (parsed !== 0 && normalized === 0) {
    throw new Error(`inventory_delta_below_precision:${INVENTORY_DECIMAL_PLACES}`);
  }
  if (!hasSupportedInventoryPrecision(parsed)) {
    throw new Error(`inventory_delta_precision_exceeded:${INVENTORY_DECIMAL_PLACES}`);
  }
  return normalized;
}

function normalizeAbsoluteQuantity(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error('invalid_inventory_quantity');
  if (!hasSupportedInventoryPrecision(parsed)) {
    throw new Error(`inventory_quantity_precision_exceeded:${INVENTORY_DECIMAL_PLACES}`);
  }
  return normalizeInventoryQuantity(parsed);
}

export async function adjustVariantBaseQuantity(
  variantId: unknown,
  delta: number,
  options: {
    session?: ClientSession;
    enforceSellable?: boolean;
    /** Keep the resulting base quantity at or above every active reservation. */
    enforceReservationFloor?: boolean;
    /**
     * Floor the base quantity at 0 instead of rejecting a decrement larger
     * than the remaining stock. Marketplace order syncs use this: the sale
     * already happened on the platform, so refusing to record it just leaves
     * the site stock permanently too high (site checkout keeps the strict
     * guard so a customer can never buy more than is available).
     */
    clampToZero?: boolean;
    reason?: string;
  } = {},
): Promise<number | undefined> {
  const objectId = toObjectId(variantId);
  const signedDelta = normalizeDelta(delta);
  const enforceReservationFloor =
    options.enforceSellable === true || options.enforceReservationFloor === true;
  if (!signedDelta) {
    const existing = await ProductModel.findOne({ 'variants._id': objectId }, { 'variants.$': 1 })
      .session(options.session ?? null)
      .lean();
    const inventory = existing?.variants?.[0]?.inventory;
    if (!inventory) return undefined;
    return computeSellableQuantity({
      baseQuantity: getInventoryBaseQuantity(inventory),
      reservations: getInventoryReservations(inventory),
    });
  }

  const currentBaseQuantityExpression = {
    $ifNull: ['$$variant.inventory.baseQuantity', '$$variant.inventory.quantity'],
  };
  const currentReservationExpression = {
    $add: [
      { $max: [{ $ifNull: ['$$variant.inventory.reservations.site', 0] }, 0] },
      { $max: [{ $ifNull: ['$$variant.inventory.reservations.digikala', 0] }, 0] },
      { $max: [{ $ifNull: ['$$variant.inventory.reservations.snapp', 0] }, 0] },
      { $max: [{ $ifNull: ['$$variant.inventory.reservations.basalaam', 0] }, 0] },
    ],
  };
  const removableQuantityExpression = enforceReservationFloor
    ? {
        $round: [
          {
            $subtract: [currentBaseQuantityExpression, currentReservationExpression],
          },
          INVENTORY_DECIMAL_PLACES,
        ],
      }
    : currentBaseQuantityExpression;

  const result = await ProductModel.updateOne(
    // clampToZero skips the sufficiency guard entirely: the update pipeline
    // below already floors baseQuantity at 0, so the filter only has to find
    // the variant.
    signedDelta < 0 && !options.clampToZero
      ? {
          $expr: {
            $gt: [
              {
                $size: {
                  $filter: {
                    input: '$variants',
                    as: 'variant',
                    cond: {
                      $and: [
                        { $eq: ['$$variant._id', objectId] },
                        {
                          $gte: [removableQuantityExpression, Math.abs(signedDelta)],
                        },
                      ],
                    },
                  },
                },
              },
              0,
            ],
          },
        }
      : { 'variants._id': objectId },
    [
      {
        $set: {
          variants: {
            $map: {
              input: '$variants',
              as: 'variant',
              in: {
                $cond: {
                  if: { $eq: ['$$variant._id', objectId] },
                  then: {
                    $mergeObjects: [
                      '$$variant',
                      {
                        inventory: {
                          $let: {
                            vars: {
                              baseQuantity: {
                                $max: [
                                  {
                                    $round: [
                                      {
                                        $add: [
                                          {
                                            $ifNull: [
                                              '$$variant.inventory.baseQuantity',
                                              '$$variant.inventory.quantity',
                                            ],
                                          },
                                          signedDelta,
                                        ],
                                      },
                                      INVENTORY_DECIMAL_PLACES,
                                    ],
                                  },
                                  0,
                                ],
                              },
                              siteReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.site', 0] },
                                  0,
                                ],
                              },
                              digikalaReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.digikala', 0] },
                                  0,
                                ],
                              },
                              snappReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.snapp', 0] },
                                  0,
                                ],
                              },
                              basalaamReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.basalaam', 0] },
                                  0,
                                ],
                              },
                            },
                            in: {
                              $mergeObjects: [
                                '$$variant.inventory',
                                {
                                  baseQuantity: '$$baseQuantity',
                                  inventoryVersion: {
                                    $add: [
                                      { $ifNull: ['$$variant.inventory.inventoryVersion', 0] },
                                      1,
                                    ],
                                  },
                                  lastStockChangeAt: '$$NOW',
                                  lastStockChangeReason:
                                    options.reason ??
                                    `base:${signedDelta > 0 ? 'increase' : 'decrease'}`,
                                  quantity: {
                                    $max: [
                                      {
                                        $round: [
                                          {
                                            $subtract: [
                                              '$$baseQuantity',
                                              {
                                                $add: [
                                                  '$$siteReserved',
                                                  '$$digikalaReserved',
                                                  '$$snappReserved',
                                                  '$$basalaamReserved',
                                                ],
                                              },
                                            ],
                                          },
                                          INVENTORY_DECIMAL_PLACES,
                                        ],
                                      },
                                      0,
                                    ],
                                  },
                                },
                              ],
                            },
                          },
                        },
                      },
                    ],
                  },
                  else: '$$variant',
                },
              },
            },
          },
        },
      },
    ],
    { session: options.session },
  ).exec();

  if (result.matchedCount === 0) {
    // In clamp mode the filter matches whenever the variant exists, so a miss
    // means the variant itself is gone — not that stock ran out.
    const reason =
      signedDelta < 0 && options.clampToZero
        ? 'variant_not_found'
        : enforceReservationFloor
          ? options.enforceSellable
            ? 'insufficient_sellable_inventory'
            : 'insufficient_reservation_floor'
          : 'insufficient_base_inventory';
    throw new Error(`${reason}:${String(variantId)}:${Math.abs(signedDelta)}`);
  }

  const updated = await ProductModel.findOne({ 'variants._id': objectId }, { 'variants.$': 1 })
    .session(options.session ?? null)
    .lean();
  const inventory = updated?.variants?.[0]?.inventory;
  if (!inventory) return undefined;
  return computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(inventory),
    reservations: getInventoryReservations(inventory),
  });
}

export async function setVariantDigikalaReservation(
  variantId: unknown,
  nextReservation: number,
  options: { session?: ClientSession; reason?: string } = {},
): Promise<number | undefined> {
  const objectId = toObjectId(variantId);
  const target = normalizeAbsoluteQuantity(nextReservation);
  await ProductModel.updateOne(
    { 'variants._id': objectId },
    [
      {
        $set: {
          variants: {
            $map: {
              input: '$variants',
              as: 'variant',
              in: {
                $cond: {
                  if: { $eq: ['$$variant._id', objectId] },
                  then: {
                    $mergeObjects: [
                      '$$variant',
                      {
                        inventory: {
                          $let: {
                            vars: {
                              baseQuantity: {
                                $ifNull: [
                                  '$$variant.inventory.baseQuantity',
                                  '$$variant.inventory.quantity',
                                ],
                              },
                              siteReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.site', 0] },
                                  0,
                                ],
                              },
                              snappReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.snapp', 0] },
                                  0,
                                ],
                              },
                              basalaamReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.basalaam', 0] },
                                  0,
                                ],
                              },
                            },
                            in: {
                              $mergeObjects: [
                                '$$variant.inventory',
                                {
                                  baseQuantity: '$$baseQuantity',
                                  inventoryVersion: {
                                    $add: [
                                      { $ifNull: ['$$variant.inventory.inventoryVersion', 0] },
                                      1,
                                    ],
                                  },
                                  lastStockChangeAt: '$$NOW',
                                  lastStockChangeReason:
                                    options.reason ?? 'reservation:digikala:set',
                                  reservations: {
                                    $mergeObjects: [
                                      {
                                        site: 0,
                                        digikala: 0,
                                        snapp: 0,
                                        basalaam: 0,
                                      },
                                      '$$variant.inventory.reservations',
                                      { digikala: target },
                                    ],
                                  },
                                  quantity: {
                                    $max: [
                                      {
                                        $round: [
                                          {
                                            $subtract: [
                                              '$$baseQuantity',
                                              {
                                                $add: [
                                                  '$$siteReserved',
                                                  target,
                                                  '$$snappReserved',
                                                  '$$basalaamReserved',
                                                ],
                                              },
                                            ],
                                          },
                                          INVENTORY_DECIMAL_PLACES,
                                        ],
                                      },
                                      0,
                                    ],
                                  },
                                },
                              ],
                            },
                          },
                        },
                      },
                    ],
                  },
                  else: '$$variant',
                },
              },
            },
          },
        },
      },
    ],
    { session: options.session },
  ).exec();

  const updated = await ProductModel.findOne({ 'variants._id': objectId }, { 'variants.$': 1 })
    .session(options.session ?? null)
    .lean();
  const inventory = updated?.variants?.[0]?.inventory;
  if (!inventory) return undefined;
  return computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(inventory),
    reservations: getInventoryReservations(inventory),
  });
}

/**
 * Apply a marketplace order hold without changing physical/base stock.
 * The caller must provide an idempotent order-line transition; this helper is
 * deliberately an atomic variant update so quantity is always rebuilt from
 * baseQuantity minus all reservation buckets.
 */
export async function adjustVariantMarketplaceReservation(
  variantId: unknown,
  channel: 'digikala' | 'snapp' | 'basalaam',
  delta: number,
  options: { session?: ClientSession; reason?: string } = {},
): Promise<number | undefined> {
  const objectId = toObjectId(variantId);
  const signedDelta = normalizeDelta(delta);
  if (!signedDelta) return adjustVariantBaseQuantity(variantId, 0, options);
  const reservationField = `reservations.${channel}`;
  const currentReservationPath = `$$variant.inventory.${reservationField}`;
  const nextTotals = {
    site: '$$site',
    digikala: '$$dgk',
    snapp: '$$snp',
    basalaam: '$$bsl',
    [channel]: '$$next',
  };
  await ProductModel.updateOne(
    { 'variants._id': objectId },
    [
      {
        $set: {
          variants: {
            $map: {
              input: '$variants',
              as: 'variant',
              in: {
                $cond: [
                  { $eq: ['$$variant._id', objectId] },
                  {
                    $mergeObjects: [
                      '$$variant',
                      {
                        inventory: {
                          $let: {
                            vars: {
                              base: {
                                $max: [
                                  {
                                    $ifNull: [
                                      '$$variant.inventory.baseQuantity',
                                      '$$variant.inventory.quantity',
                                    ],
                                  },
                                  0,
                                ],
                              },
                              site: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.site', 0] },
                                  0,
                                ],
                              },
                              dgk: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.digikala', 0] },
                                  0,
                                ],
                              },
                              snp: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.snapp', 0] },
                                  0,
                                ],
                              },
                              bsl: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.basalaam', 0] },
                                  0,
                                ],
                              },
                              current: { $max: [{ $ifNull: [currentReservationPath, 0] }, 0] },
                            },
                            in: {
                              $let: {
                                vars: { next: { $max: [{ $add: ['$$current', signedDelta] }, 0] } },
                                in: {
                                  $mergeObjects: [
                                    '$$variant.inventory',
                                    {
                                      baseQuantity: '$$base',
                                      reservations: {
                                        $mergeObjects: [
                                          {
                                            site: '$$site',
                                            digikala: '$$dgk',
                                            snapp: '$$snp',
                                            basalaam: '$$bsl',
                                          },
                                          { [channel]: '$$next' },
                                        ],
                                      },
                                      quantity: {
                                        $max: [
                                          {
                                            $round: [
                                              {
                                                $subtract: [
                                                  '$$base',
                                                  { $add: Object.values(nextTotals) },
                                                ],
                                              },
                                              INVENTORY_DECIMAL_PLACES,
                                            ],
                                          },
                                          0,
                                        ],
                                      },
                                      inventoryVersion: {
                                        $add: [
                                          { $ifNull: ['$$variant.inventory.inventoryVersion', 0] },
                                          1,
                                        ],
                                      },
                                      lastStockChangeAt: '$$NOW',
                                      lastStockChangeReason:
                                        options.reason ?? `reservation:${channel}:delta`,
                                    },
                                  ],
                                },
                              },
                            },
                          },
                        },
                      },
                    ],
                  },
                  '$$variant',
                ],
              },
            },
          },
        },
      },
    ],
    { session: options.session },
  ).exec();
  const updated = await ProductModel.findOne({ 'variants._id': objectId }, { 'variants.$': 1 })
    .session(options.session ?? null)
    .lean();
  const inventory = updated?.variants?.[0]?.inventory;
  return inventory
    ? computeSellableQuantity({
        baseQuantity: getInventoryBaseQuantity(inventory),
        reservations: getInventoryReservations(inventory),
      })
    : undefined;
}

export async function setVariantBaseQuantity(
  variantId: unknown,
  nextBaseQuantity: number,
  options: { session?: ClientSession; enforceReservationFloor?: boolean; reason?: string } = {},
): Promise<number | undefined> {
  const objectId = toObjectId(variantId);
  const target = normalizeAbsoluteQuantity(nextBaseQuantity);
  const result = await ProductModel.updateOne(
    options.enforceReservationFloor
      ? {
          $expr: {
            $gt: [
              {
                $size: {
                  $filter: {
                    input: '$variants',
                    as: 'variant',
                    cond: {
                      $and: [
                        { $eq: ['$$variant._id', objectId] },
                        {
                          $gte: [
                            target,
                            {
                              $round: [
                                {
                                  $add: [
                                    {
                                      $max: [
                                        {
                                          $ifNull: ['$$variant.inventory.reservations.site', 0],
                                        },
                                        0,
                                      ],
                                    },
                                    {
                                      $max: [
                                        {
                                          $ifNull: ['$$variant.inventory.reservations.digikala', 0],
                                        },
                                        0,
                                      ],
                                    },
                                    {
                                      $max: [
                                        {
                                          $ifNull: ['$$variant.inventory.reservations.snapp', 0],
                                        },
                                        0,
                                      ],
                                    },
                                    {
                                      $max: [
                                        {
                                          $ifNull: ['$$variant.inventory.reservations.basalaam', 0],
                                        },
                                        0,
                                      ],
                                    },
                                  ],
                                },
                                INVENTORY_DECIMAL_PLACES,
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
              },
              0,
            ],
          },
        }
      : { 'variants._id': objectId },
    [
      {
        $set: {
          variants: {
            $map: {
              input: '$variants',
              as: 'variant',
              in: {
                $cond: {
                  if: { $eq: ['$$variant._id', objectId] },
                  then: {
                    $mergeObjects: [
                      '$$variant',
                      {
                        inventory: {
                          $let: {
                            vars: {
                              baseQuantity: target,
                              siteReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.site', 0] },
                                  0,
                                ],
                              },
                              digikalaReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.digikala', 0] },
                                  0,
                                ],
                              },
                              snappReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.snapp', 0] },
                                  0,
                                ],
                              },
                              basalaamReserved: {
                                $max: [
                                  { $ifNull: ['$$variant.inventory.reservations.basalaam', 0] },
                                  0,
                                ],
                              },
                            },
                            in: {
                              $mergeObjects: [
                                '$$variant.inventory',
                                {
                                  baseQuantity: '$$baseQuantity',
                                  inventoryVersion: {
                                    $add: [
                                      { $ifNull: ['$$variant.inventory.inventoryVersion', 0] },
                                      1,
                                    ],
                                  },
                                  lastStockChangeAt: '$$NOW',
                                  lastStockChangeReason: options.reason ?? 'base:set',
                                  quantity: {
                                    $max: [
                                      {
                                        $round: [
                                          {
                                            $subtract: [
                                              '$$baseQuantity',
                                              {
                                                $add: [
                                                  '$$siteReserved',
                                                  '$$digikalaReserved',
                                                  '$$snappReserved',
                                                  '$$basalaamReserved',
                                                ],
                                              },
                                            ],
                                          },
                                          INVENTORY_DECIMAL_PLACES,
                                        ],
                                      },
                                      0,
                                    ],
                                  },
                                },
                              ],
                            },
                          },
                        },
                      },
                    ],
                  },
                  else: '$$variant',
                },
              },
            },
          },
        },
      },
    ],
    { session: options.session },
  ).exec();

  if (options.enforceReservationFloor && result.matchedCount === 0) {
    throw new Error(
      'موجودی اصلی نمی‌تواند کمتر از مجموع رزرو فعال باشد؛ رزروها هم‌زمان تغییر کرده‌اند.',
    );
  }

  const updated = await ProductModel.findOne({ 'variants._id': objectId }, { 'variants.$': 1 })
    .session(options.session ?? null)
    .lean();
  const inventory = updated?.variants?.[0]?.inventory;
  if (!inventory) return undefined;
  return computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(inventory),
    reservations: getInventoryReservations(inventory),
  });
}

/**
 * Atomically adjust the site's order reservation ledger and recompute sellable
 * quantity. Positive deltas cannot exceed current sellable stock; negative deltas
 * cannot release more than the site currently owns. Passing a WMS transaction
 * session keeps bin allocations and the product ledger in one commit.
 */
export async function adjustVariantSiteReservation(
  variantId: unknown,
  delta: number,
  options: { session?: ClientSession; reason?: string } = {},
): Promise<number | undefined> {
  const objectId = toObjectId(variantId);
  const signedDelta = normalizeDelta(delta);
  if (!signedDelta) {
    const existing = await ProductModel.findOne({ 'variants._id': objectId }, { 'variants.$': 1 })
      .session(options.session ?? null)
      .lean();
    const inventory = existing?.variants?.[0]?.inventory;
    if (!inventory) return undefined;
    return computeSellableQuantity({
      baseQuantity: getInventoryBaseQuantity(inventory),
      reservations: getInventoryReservations(inventory),
    });
  }

  const baseQuantity = {
    $ifNull: ['$$variant.inventory.baseQuantity', '$$variant.inventory.quantity'],
  };
  const siteReserved = {
    $max: [{ $ifNull: ['$$variant.inventory.reservations.site', 0] }, 0],
  };
  const digikalaReserved = {
    $max: [{ $ifNull: ['$$variant.inventory.reservations.digikala', 0] }, 0],
  };
  const snappReserved = {
    $max: [{ $ifNull: ['$$variant.inventory.reservations.snapp', 0] }, 0],
  };
  const basalaamReserved = {
    $max: [{ $ifNull: ['$$variant.inventory.reservations.basalaam', 0] }, 0],
  };
  const totalReserved = {
    $add: [siteReserved, digikalaReserved, snappReserved, basalaamReserved],
  };
  const capacityGuard =
    signedDelta > 0
      ? {
          $gte: [
            {
              $round: [{ $subtract: [baseQuantity, totalReserved] }, INVENTORY_DECIMAL_PLACES],
            },
            signedDelta,
          ],
        }
      : { $gte: [siteReserved, Math.abs(signedDelta)] };

  const result = await ProductModel.updateOne(
    {
      $expr: {
        $gt: [
          {
            $size: {
              $filter: {
                input: '$variants',
                as: 'variant',
                cond: { $and: [{ $eq: ['$$variant._id', objectId] }, capacityGuard] },
              },
            },
          },
          0,
        ],
      },
    },
    [
      {
        $set: {
          variants: {
            $map: {
              input: '$variants',
              as: 'variant',
              in: {
                $cond: {
                  if: { $eq: ['$$variant._id', objectId] },
                  then: {
                    $mergeObjects: [
                      '$$variant',
                      {
                        inventory: {
                          $let: {
                            vars: {
                              baseQuantity,
                              nextSiteReserved: {
                                $round: [
                                  { $add: [siteReserved, signedDelta] },
                                  INVENTORY_DECIMAL_PLACES,
                                ],
                              },
                              digikalaReserved,
                              snappReserved,
                              basalaamReserved,
                            },
                            in: {
                              $mergeObjects: [
                                '$$variant.inventory',
                                {
                                  baseQuantity: '$$baseQuantity',
                                  inventoryVersion: {
                                    $add: [
                                      { $ifNull: ['$$variant.inventory.inventoryVersion', 0] },
                                      1,
                                    ],
                                  },
                                  lastStockChangeAt: '$$NOW',
                                  lastStockChangeReason:
                                    options.reason ??
                                    `reservation:site:${signedDelta > 0 ? 'hold' : 'release'}`,
                                  reservations: {
                                    $mergeObjects: [
                                      {
                                        site: 0,
                                        digikala: 0,
                                        snapp: 0,
                                        basalaam: 0,
                                      },
                                      '$$variant.inventory.reservations',
                                      { site: '$$nextSiteReserved' },
                                    ],
                                  },
                                  quantity: {
                                    $max: [
                                      {
                                        $round: [
                                          {
                                            $subtract: [
                                              '$$baseQuantity',
                                              {
                                                $add: [
                                                  '$$nextSiteReserved',
                                                  '$$digikalaReserved',
                                                  '$$snappReserved',
                                                  '$$basalaamReserved',
                                                ],
                                              },
                                            ],
                                          },
                                          INVENTORY_DECIMAL_PLACES,
                                        ],
                                      },
                                      0,
                                    ],
                                  },
                                },
                              ],
                            },
                          },
                        },
                      },
                    ],
                  },
                  else: '$$variant',
                },
              },
            },
          },
        },
      },
    ],
    { session: options.session },
  ).exec();

  if (result.matchedCount === 0) {
    throw new Error(
      signedDelta > 0
        ? `insufficient_sellable_inventory:${String(variantId)}:${signedDelta}`
        : `insufficient_site_reservation:${String(variantId)}:${Math.abs(signedDelta)}`,
    );
  }

  const updated = await ProductModel.findOne({ 'variants._id': objectId }, { 'variants.$': 1 })
    .session(options.session ?? null)
    .lean();
  const inventory = updated?.variants?.[0]?.inventory;
  if (!inventory) return undefined;
  return computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(inventory),
    reservations: getInventoryReservations(inventory),
  });
}
