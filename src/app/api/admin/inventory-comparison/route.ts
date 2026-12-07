import { NextRequest, NextResponse } from 'next/server';
import { Types, type PipelineStage } from 'mongoose';

import ProductModel from '@/business/model-access/catalog/Product';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { logErrorLater } from '@/observability/error-log';
import { syncLinkedVariantToServices } from '@/services/sync/service-stock';
import { setVariantBaseQuantity } from '@/services/inventory/variant-inventory-state';
import { getSiteInventoryState } from '@/lib/inventory-comparison-state';
import { INVENTORY_DECIMAL_PLACES, INVENTORY_QUANTITY_EPSILON } from '@/lib/inventory-state';
import {
  marketplaceBufferedStockMongoExpression,
  marketplaceStockMongoExpression,
} from '@/lib/marketplace-stock';
import { getMarketplaceStockBuffer } from '@/services/settings/settingsService';
import { INVENTORY_SYNC_BATCH_SIZE } from '@/lib/inventory-sync-batching';

export const runtime = 'nodejs';

const DEFAULT_LIMIT = 25;
const MAX_SYNC_ITEMS = INVENTORY_SYNC_BATCH_SIZE;
const SYNC_CONCURRENCY = 8;
const SERVICES = ['digikala', 'snapp', 'basalaam'] as const;
type ServiceName = (typeof SERVICES)[number];

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toPositiveInt(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

/** `$$service.quantity` differs from `expected` by more than rounding noise. */
function differsFrom(actual: unknown, expected: unknown) {
  return {
    $gt: [{ $abs: { $subtract: [actual, expected] } }, INVENTORY_QUANTITY_EPSILON],
  };
}

function serviceMismatchExpression(serviceField: string) {
  // The push withholds `marketplaceStockBuffer` units, so the buffered figure is
  // an equally correct state for a listing to be in. Accepting only the raw one
  // made every linked row read as «اختلاف» the moment a buffer was configured.
  const buffer = getMarketplaceStockBuffer();
  if (serviceField === 'digikala') {
    // Digikala distributes one shared sellable balance between seller rows:
    // the row that owns a reservation receives the remaining balance plus its
    // own hold, while the next row receives only the remaining balance.
    const rowReservation = (serviceExpression: string) => ({
      $max: [
        {
          $add: [
            { $max: [{ $ifNull: [`${serviceExpression}.sellerReservation`, 0] }, 0] },
            { $max: [{ $ifNull: [`${serviceExpression}.digikalaReservation`, 0] }, 0] },
          ],
        },
        { $max: [{ $ifNull: [`${serviceExpression}.activeOrderReservation`, 0] }, 0] },
      ],
    });
    // Digikala branches share one reservation ledger. Taking the maximum
    // avoids counting the same held units once per seller branch.
    const expectedQuantity = { $ifNull: ['$marketplaceStock', 0] };
    const warehouseStock = { $max: [{ $ifNull: ['$$service.warehouseStock', 0] }, 0] };
    const serviceQuantity = {
      $add: [{ $ifNull: ['$$service.quantity', 0] }, warehouseStock],
    };
    const expectedWithOwnReservation = {
      $add: [expectedQuantity, rowReservation('$$service'), warehouseStock],
    };
    const bufferedAvailable = marketplaceBufferedStockMongoExpression('$marketplaceStock', buffer);
    const bufferedExpected = {
      $add: [bufferedAvailable, rowReservation('$$service'), warehouseStock],
    };
    return {
      $anyElementTrue: {
        $map: {
          input: '$digikala',
          as: 'service',
          in: {
            // An inactive/archived listing is intentionally unavailable. Its
            // cached quantity is historical and must not create a live drift.
            $and: [
              { $ne: [{ $ifNull: ['$$service.active', true] }, false] },
              { $ne: [{ $ifNull: ['$$service.archived', false] }, true] },
              { $ne: [{ $ifNull: ['$$service.linkageIssue', false] }, true] },
              differsFrom(serviceQuantity, { $add: [expectedQuantity, warehouseStock] }),
              differsFrom(serviceQuantity, expectedWithOwnReservation),
              differsFrom(serviceQuantity, { $add: [bufferedAvailable, warehouseStock] }),
              differsFrom(serviceQuantity, bufferedExpected),
            ],
          },
        },
      },
    };
  }
  const availableAfterReservation = { $ifNull: ['$marketplaceStock', 0] };
  const bufferedAvailable = marketplaceBufferedStockMongoExpression('$marketplaceStock', buffer);
  const bufferedAfterReservation = bufferedAvailable;
  return {
    $anyElementTrue: {
      $map: {
        input: `$${serviceField}`,
        as: 'service',
        in: {
          $and: [
            // Only a live, valid marketplace listing can have a live stock
            // mismatch. Retired rows retain their last quantity for audit but
            // must not paint the product red.
            { $ne: [{ $ifNull: ['$$service.active', true] }, false] },
            { $ne: [{ $ifNull: ['$$service.archived', false] }, true] },
            { $ne: [{ $ifNull: ['$$service.linkageIssue', false] }, true] },
            {
              $and: [
                differsFrom('$$service.quantity', availableAfterReservation),
                differsFrom('$$service.quantity', bufferedAfterReservation),
              ],
            },
          ],
        },
      },
    },
  };
}

function parseService(value: string | null): ServiceName | null {
  return SERVICES.includes(value as ServiceName) ? (value as ServiceName) : null;
}

function buildStatusFilter(status: string, service: ServiceName | null): PipelineStage | null {
  if (service) {
    const serviceCount = `${service}Count`;
    const connected = { [serviceCount]: { $gt: 0 } };
    if (status === 'issues') {
      return {
        $match: {
          ...connected,
          $or: [{ [`${service}Mismatch`]: true }, { availabilityIssue: true }],
        },
      };
    }
    if (status === 'mismatch') {
      return { $match: { ...connected, [`${service}Mismatch`]: true } };
    }
    if (status === 'synced')
      return {
        $match: {
          [`${service}Mismatch`]: false,
          [`${service}Count`]: { $gt: 0 },
          availabilityIssue: false,
        },
      };
    if (status === 'unlinked') return { $match: { [`${service}Count`]: 0 } };
    if (status === 'availability') return { $match: { ...connected, availabilityIssue: true } };
    if (status === 'reserved') return { $match: { ...connected, fullyReserved: true } };
    if (status === 'partial') return { $match: { ...connected, syncStatus: 'partial' } };
    if (status === 'all') return { $match: connected };
  }
  if (status === 'issues') {
    return { $match: { $or: [{ hasMismatch: true }, { availabilityIssue: true }] } };
  }
  if (status === 'availability') return { $match: { availabilityIssue: true } };
  if (status === 'reserved') return { $match: { fullyReserved: true } };
  if (status === 'mismatch') return { $match: { hasMismatch: true } };
  if (status === 'synced')
    return {
      $match: { hasMismatch: false, availabilityIssue: false, linkedServiceCount: { $gt: 0 } },
    };
  if (status === 'partial') return { $match: { syncStatus: 'partial' } };
  if (status === 'unlinked') return { $match: { linkedServiceCount: 0 } };
  return null;
}

function buildRiskFilter(risk: string | null): PipelineStage | null {
  if (risk === 'critical') return { $match: { inventoryRiskScore: { $gte: 100 } } };
  if (risk === 'warning') {
    return { $match: { inventoryRiskScore: { $gt: 0, $lt: 100 } } };
  }
  if (risk === 'any') return { $match: { inventoryRiskScore: { $gt: 0 } } };
  if (risk === 'ok') return { $match: { inventoryRiskScore: { $lte: 0 } } };
  return null;
}

function buildBasePipeline(searchTerm: string) {
  const safeSearch = searchTerm.trim() ? escapeRegex(searchTerm.trim()) : '';
  const pipeline: PipelineStage[] = [
    { $match: { 'variants.0': { $exists: true } } },
    { $unwind: '$variants' },
    {
      $project: {
        title: 1,
        slug: 1,
        updatedAt: 1,
        variants: 1,
      },
    },
    {
      $addFields: {
        variantObjectId: '$variants._id',
        variantIdText: { $toString: '$variants._id' },
        // `quantity` is already the sellable/available amount: the sync keeps it as
        // baseQuantity minus every channel reservation. So siteStock === «موجودی در دسترس».
        siteStock: {
          $round: [{ $ifNull: ['$variants.inventory.quantity', 0] }, INVENTORY_DECIMAL_PLACES],
        },
        // «موجودی اصلی» before reservations are taken out. Older variants written
        // before baseQuantity existed fall back to quantity (no reservations yet).
        siteBaseQuantity: {
          $let: {
            vars: {
              base: '$variants.inventory.baseQuantity',
              qty: { $ifNull: ['$variants.inventory.quantity', 0] },
            },
            in: {
              $cond: [
                { $and: [{ $ne: ['$$base', null] }, { $gte: ['$$base', 0] }] },
                { $round: ['$$base', INVENTORY_DECIMAL_PLACES] },
                { $max: [{ $round: ['$$qty', INVENTORY_DECIMAL_PLACES] }, 0] },
              ],
            },
          },
        },
        siteReservations: {
          site: {
            $max: [
              {
                $round: [
                  { $ifNull: ['$variants.inventory.reservations.site', 0] },
                  INVENTORY_DECIMAL_PLACES,
                ],
              },
              0,
            ],
          },
          digikala: {
            $max: [
              {
                $round: [
                  { $ifNull: ['$variants.inventory.reservations.digikala', 0] },
                  INVENTORY_DECIMAL_PLACES,
                ],
              },
              0,
            ],
          },
          snapp: {
            $max: [
              {
                $round: [
                  { $ifNull: ['$variants.inventory.reservations.snapp', 0] },
                  INVENTORY_DECIMAL_PLACES,
                ],
              },
              0,
            ],
          },
          basalaam: {
            $max: [
              {
                $round: [
                  { $ifNull: ['$variants.inventory.reservations.basalaam', 0] },
                  INVENTORY_DECIMAL_PLACES,
                ],
              },
              0,
            ],
          },
        },
        barcodeText: { $ifNull: ['$variants.barcode', ''] },
      },
    },
    {
      $addFields: {
        // External marketplaces accept whole sellable units. Flooring a
        // fractional site balance is conservative and avoids overselling the
        // remainder while keeping the site's weighted inventory exact.
        marketplaceStock: marketplaceStockMongoExpression('$siteStock'),
        siteReservedTotal: {
          $round: [
            {
              $add: [
                '$siteReservations.site',
                '$siteReservations.digikala',
                '$siteReservations.snapp',
                '$siteReservations.basalaam',
              ],
            },
            INVENTORY_DECIMAL_PLACES,
          ],
        },
      },
    },
    {
      $addFields: {
        siteExpectedAvailable: {
          $max: [
            {
              $round: [
                { $subtract: ['$siteBaseQuantity', '$siteReservedTotal'] },
                INVENTORY_DECIMAL_PLACES,
              ],
            },
            0,
          ],
        },
        overReservedBy: {
          $max: [
            {
              $round: [
                { $subtract: ['$siteReservedTotal', '$siteBaseQuantity'] },
                INVENTORY_DECIMAL_PLACES,
              ],
            },
            0,
          ],
        },
        fullyReserved: {
          $and: [
            { $gt: ['$siteBaseQuantity', 0] },
            {
              $lte: [
                { $abs: { $subtract: ['$siteReservedTotal', '$siteBaseQuantity'] } },
                INVENTORY_QUANTITY_EPSILON,
              ],
            },
          ],
        },
      },
    },
    {
      $addFields: {
        siteAvailableDelta: {
          $round: [
            { $subtract: ['$siteStock', '$siteExpectedAvailable'] },
            INVENTORY_DECIMAL_PLACES,
          ],
        },
        siteQuantityMismatch: {
          $gt: [
            { $abs: { $subtract: ['$siteStock', '$siteExpectedAvailable'] } },
            INVENTORY_QUANTITY_EPSILON,
          ],
        },
        // A fully-reserved item is a valid operational state. It becomes a real
        // inventory issue only when the reservation ledger exceeds the base or
        // the stored sellable quantity disagrees with base − reservations.
        availabilityIssue: {
          $or: [
            { $gt: ['$overReservedBy', INVENTORY_QUANTITY_EPSILON] },
            {
              $gt: [
                { $abs: { $subtract: ['$siteStock', '$siteExpectedAvailable'] } },
                INVENTORY_QUANTITY_EPSILON,
              ],
            },
          ],
        },
        inventoryVersion: { $ifNull: ['$variants.inventory.inventoryVersion', 0] },
        lastStockChangeAt: '$variants.inventory.lastStockChangeAt',
        lastStockChangeReason: '$variants.inventory.lastStockChangeReason',
      },
    },
  ];

  if (safeSearch) {
    pipeline.push({
      $match: {
        $or: [
          { title: { $regex: safeSearch, $options: 'i' } },
          { slug: { $regex: safeSearch, $options: 'i' } },
          { 'variants.barcode': { $regex: safeSearch, $options: 'i' } },
          { 'variants.sku': { $regex: safeSearch, $options: 'i' } },
        ],
      },
    });
  }

  // Match marketplace records by variantId OR barcode. A bare variantId join
  // drops every record whose variantId went stale after a catalog re-import, so
  // those linked variants showed up as "unlinked" / never compared. barcode is
  // the stable business key the sync uses.
  const linkLookup = (from: string, as: string): PipelineStage.Lookup => ({
    $lookup: {
      from,
      let: { vid: '$variantObjectId', bc: '$barcodeText' },
      pipeline: [
        {
          $match: {
            $expr: {
              $or: [
                { $eq: ['$variantId', '$$vid'] },
                {
                  $and: [{ $ne: ['$$bc', ''] }, { $eq: ['$barcode', '$$bc'] }],
                },
              ],
            },
          },
        },
        {
          $project: {
            vendorId: 1,
            dgkVariantId: 1,
            barcode: 1,
            quantity: { $ifNull: ['$quantity', 0] },
            sellerReservation: { $ifNull: ['$sellerReservation', 0] },
            digikalaReservation: { $ifNull: ['$digikalaReservation', 0] },
            warehouseStock: { $ifNull: ['$warehouseStock', 0] },
            onTheWayStock: { $ifNull: ['$onTheWayStock', 0] },
            displayName: 1,
            updatedAt: 1,
          },
        },
        { $sort: { vendorId: 1, dgkVariantId: 1, barcode: 1, displayName: 1, _id: 1 } },
      ],
      as,
    },
  });

  pipeline.push(
    linkLookup('dgkvariants', 'digikala'),
    linkLookup('snpvariants', 'snapp'),
    linkLookup('bslvariants', 'basalaam'),
    {
      $lookup: {
        from: 'dgkorders',
        let: {
          dgkVendorIds: '$digikala.vendorId',
          dgkVariantIds: '$digikala.dgkVariantId',
          bc: '$barcodeText',
        },
        pipeline: [
          {
            $match: {
              status: 'pending',
              $expr: {
                $and: [
                  { $in: ['$vendorId', '$$dgkVendorIds'] },
                  {
                    $or: [
                      { $in: ['$dgkVariantId', '$$dgkVariantIds'] },
                      { $and: [{ $ne: ['$$bc', ''] }, { $eq: ['$barcode', '$$bc'] }] },
                    ],
                  },
                ],
              },
            },
          },
          {
            $group: {
              _id: {
                vendorId: '$vendorId',
                dgkVariantId: '$dgkVariantId',
                barcode: '$barcode',
              },
              quantity: { $sum: { $ifNull: ['$quantity', 0] } },
              orderCount: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              vendorId: '$_id.vendorId',
              dgkVariantId: '$_id.dgkVariantId',
              barcode: '$_id.barcode',
              quantity: 1,
              orderCount: 1,
            },
          },
        ],
        as: 'digikalaActiveOrders',
      },
    },
    {
      $addFields: {
        digikala: {
          $map: {
            input: '$digikala',
            as: 'item',
            in: {
              $let: {
                vars: {
                  activeOrders: {
                    $filter: {
                      input: '$digikalaActiveOrders',
                      as: 'order',
                      cond: {
                        $and: [
                          { $eq: ['$$order.vendorId', '$$item.vendorId'] },
                          {
                            $or: [
                              { $eq: ['$$order.dgkVariantId', '$$item.dgkVariantId'] },
                              {
                                $and: [
                                  { $ne: ['$$item.barcode', ''] },
                                  { $eq: ['$$order.barcode', '$$item.barcode'] },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    },
                  },
                },
                in: {
                  $mergeObjects: [
                    '$$item',
                    {
                      activeOrderReservation: { $sum: '$$activeOrders.quantity' },
                      activeOrderCount: { $sum: '$$activeOrders.orderCount' },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    {
      $addFields: {
        digikalaReservationFromRows: {
          $let: {
            vars: {
              shared: {
                $max: {
                  $map: {
                    input: '$digikala',
                    as: 'item',
                    in: { $max: [{ $ifNull: ['$$item.digikalaReservation', 0] }, 0] },
                  },
                },
              },
              independent: {
                $sum: {
                  $map: {
                    input: '$digikala',
                    as: 'item',
                    in: { $max: [{ $ifNull: ['$$item.sellerReservation', 0] }, 0] },
                  },
                },
              },
              activeOrders: {
                $max: {
                  $map: {
                    input: '$digikala',
                    as: 'item',
                    in: { $max: [{ $ifNull: ['$$item.activeOrderReservation', 0] }, 0] },
                  },
                },
              },
            },
            in: {
              $max: [{ $add: ['$$shared', '$$independent'] }, '$$activeOrders'],
            },
          },
        },
      },
    },
    {
      $addFields: {
        siteReservations: {
          site: '$siteReservations.site',
          digikala: {
            $max: [
              '$siteReservations.digikala',
              { $round: ['$digikalaReservationFromRows', INVENTORY_DECIMAL_PLACES] },
            ],
          },
          snapp: '$siteReservations.snapp',
          basalaam: '$siteReservations.basalaam',
        },
      },
    },
    {
      $addFields: {
        siteReservedTotal: {
          $round: [
            {
              $add: [
                '$siteReservations.site',
                '$siteReservations.digikala',
                '$siteReservations.snapp',
                '$siteReservations.basalaam',
              ],
            },
            INVENTORY_DECIMAL_PLACES,
          ],
        },
      },
    },
    {
      $addFields: {
        siteExpectedAvailable: {
          $max: [
            {
              $round: [
                { $subtract: ['$siteBaseQuantity', '$siteReservedTotal'] },
                INVENTORY_DECIMAL_PLACES,
              ],
            },
            0,
          ],
        },
        marketplaceStock: marketplaceStockMongoExpression({
          $max: [
            {
              $round: [
                { $subtract: ['$siteBaseQuantity', '$siteReservedTotal'] },
                INVENTORY_DECIMAL_PLACES,
              ],
            },
            0,
          ],
        }),
        overReservedBy: {
          $max: [
            {
              $round: [
                { $subtract: ['$siteReservedTotal', '$siteBaseQuantity'] },
                INVENTORY_DECIMAL_PLACES,
              ],
            },
            0,
          ],
        },
        fullyReserved: {
          $and: [
            { $gt: ['$siteBaseQuantity', 0] },
            {
              $lte: [
                { $abs: { $subtract: ['$siteReservedTotal', '$siteBaseQuantity'] } },
                INVENTORY_QUANTITY_EPSILON,
              ],
            },
          ],
        },
      },
    },
    {
      $addFields: {
        siteAvailableDelta: {
          $round: [
            { $subtract: ['$siteStock', '$siteExpectedAvailable'] },
            INVENTORY_DECIMAL_PLACES,
          ],
        },
        siteQuantityMismatch: {
          $gt: [
            { $abs: { $subtract: ['$siteStock', '$siteExpectedAvailable'] } },
            INVENTORY_QUANTITY_EPSILON,
          ],
        },
        availabilityIssue: {
          $or: [
            { $gt: ['$overReservedBy', INVENTORY_QUANTITY_EPSILON] },
            {
              $gt: [
                { $abs: { $subtract: ['$siteStock', '$siteExpectedAvailable'] } },
                INVENTORY_QUANTITY_EPSILON,
              ],
            },
          ],
        },
      },
    },
    {
      $addFields: {
        digikalaCount: { $size: '$digikala' },
        snappCount: { $size: '$snapp' },
        basalaamCount: { $size: '$basalaam' },
        digikalaMismatch: serviceMismatchExpression('digikala'),
        snappMismatch: serviceMismatchExpression('snapp'),
        basalaamMismatch: serviceMismatchExpression('basalaam'),
      },
    },
    {
      $addFields: {
        hasMismatch: {
          $or: ['$digikalaMismatch', '$snappMismatch', '$basalaamMismatch'],
        },
        serviceCount: {
          $add: ['$digikalaCount', '$snappCount', '$basalaamCount'],
        },
        linkedServiceCount: {
          $add: [
            { $cond: [{ $gt: ['$digikalaCount', 0] }, 1, 0] },
            { $cond: [{ $gt: ['$snappCount', 0] }, 1, 0] },
            { $cond: [{ $gt: ['$basalaamCount', 0] }, 1, 0] },
          ],
        },
        missingServices: {
          $concatArrays: [
            { $cond: [{ $gt: ['$digikalaCount', 0] }, [], ['digikala']] },
            { $cond: [{ $gt: ['$snappCount', 0] }, [], ['snapp']] },
            { $cond: [{ $gt: ['$basalaamCount', 0] }, [], ['basalaam']] },
          ],
        },
      },
    },
    {
      $addFields: {
        syncStatus: {
          $switch: {
            branches: [
              { case: { $eq: ['$linkedServiceCount', 0] }, then: 'unlinked' },
              { case: '$hasMismatch', then: 'mismatch' },
              { case: { $lt: ['$linkedServiceCount', SERVICES.length] }, then: 'partial' },
            ],
            default: 'synced',
          },
        },
        lastServiceUpdatedAt: {
          $max: [
            { $max: '$digikala.updatedAt' },
            { $max: '$snapp.updatedAt' },
            { $max: '$basalaam.updatedAt' },
          ],
        },
      },
    },
    {
      $addFields: {
        inventoryRiskScore: {
          $add: [
            { $cond: [{ $gt: ['$overReservedBy', INVENTORY_QUANTITY_EPSILON] }, 100, 0] },
            { $cond: ['$siteQuantityMismatch', 80, 0] },
            { $cond: ['$hasMismatch', 45, 0] },
            {
              $cond: [
                {
                  $and: [
                    { $gt: ['$siteBaseQuantity', INVENTORY_QUANTITY_EPSILON] },
                    { $lte: ['$siteStock', INVENTORY_QUANTITY_EPSILON] },
                    { $lte: ['$siteReservedTotal', INVENTORY_QUANTITY_EPSILON] },
                  ],
                },
                25,
                0,
              ],
            },
          ],
        },
        inventoryRiskReasons: {
          $concatArrays: [
            {
              $cond: [
                { $gt: ['$overReservedBy', INVENTORY_QUANTITY_EPSILON] },
                ['رزروها بیشتر از موجودی اصلی هستند.'],
                [],
              ],
            },
            {
              $cond: [
                '$siteQuantityMismatch',
                ['موجودی قابل فروش با فرمول موجودی اصلی منهای رزرو برابر نیست.'],
                [],
              ],
            },
            {
              $cond: ['$hasMismatch', ['حداقل یک مارکت‌پلیس با موجودی هدف اختلاف دارد.'], []],
            },
            {
              $cond: [
                {
                  $and: [
                    { $gt: ['$siteBaseQuantity', INVENTORY_QUANTITY_EPSILON] },
                    { $lte: ['$siteStock', INVENTORY_QUANTITY_EPSILON] },
                    { $lte: ['$siteReservedTotal', INVENTORY_QUANTITY_EPSILON] },
                  ],
                },
                ['موجودی اصلی مثبت است اما موجودی قابل فروش صفر است.'],
                [],
              ],
            },
          ],
        },
      },
    },
  );

  return pipeline;
}

function projectItemStage() {
  return {
    $project: {
      _id: 0,
      variantId: '$variantIdText',
      productId: { $toString: '$_id' },
      title: '$title',
      slug: '$slug',
      sku: '$variants.sku',
      barcode: '$variants.barcode',
      imageId: {
        $cond: [
          { $gt: [{ $size: { $ifNull: ['$variants.mediaIds', []] } }, 0] },
          { $toString: { $arrayElemAt: ['$variants.mediaIds', 0] } },
          null,
        ],
      },
      siteStock: '$siteStock',
      marketplaceStock: '$marketplaceStock',
      siteAvailable: '$siteStock',
      siteBaseQuantity: '$siteBaseQuantity',
      siteExpectedAvailable: '$siteExpectedAvailable',
      siteReservations: '$siteReservations',
      siteReservedTotal: '$siteReservedTotal',
      siteAvailableDelta: '$siteAvailableDelta',
      siteQuantityMismatch: '$siteQuantityMismatch',
      overReservedBy: '$overReservedBy',
      fullyReserved: '$fullyReserved',
      availabilityIssue: 1,
      discrepancyClassification: {
        $switch: {
          branches: [
            { case: { $gt: ['$overReservedBy', INVENTORY_QUANTITY_EPSILON] }, then: 'data_error' },
            { case: '$availabilityIssue', then: 'real' },
            { case: '$hasMismatch', then: 'real' },
          ],
          default: 'none',
        },
      },
      inventoryRiskScore: 1,
      inventoryRiskLevel: {
        $switch: {
          branches: [
            { case: { $gte: ['$inventoryRiskScore', 100] }, then: 'critical' },
            { case: { $gt: ['$inventoryRiskScore', 0] }, then: 'warning' },
          ],
          default: 'ok',
        },
      },
      inventoryRiskReasons: 1,
      inventoryVersion: 1,
      lastStockChangeAt: 1,
      lastStockChangeReason: 1,
      hasMismatch: 1,
      syncStatus: 1,
      serviceCount: 1,
      linkedServiceCount: 1,
      missingServices: 1,
      services: {
        digikala: {
          $map: {
            input: '$digikala',
            as: 'item',
            in: {
              id: { $toString: '$$item._id' },
              vendorId: '$$item.vendorId',
              quantity: '$$item.quantity',
              warehouseStock: '$$item.warehouseStock',
              onTheWayStock: '$$item.onTheWayStock',
              sellerReservation: '$$item.sellerReservation',
              digikalaReservation: '$$item.digikalaReservation',
              activeOrderReservation: '$$item.activeOrderReservation',
              activeOrderCount: '$$item.activeOrderCount',
              displayName: '$$item.displayName',
              updatedAt: '$$item.updatedAt',
            },
          },
        },
        snapp: {
          $map: {
            input: '$snapp',
            as: 'item',
            in: {
              id: { $toString: '$$item._id' },
              vendorId: '$$item.vendorId',
              quantity: '$$item.quantity',
              displayName: '$$item.displayName',
              updatedAt: '$$item.updatedAt',
            },
          },
        },
        basalaam: {
          $map: {
            input: '$basalaam',
            as: 'item',
            in: {
              id: { $toString: '$$item._id' },
              vendorId: '$$item.vendorId',
              quantity: '$$item.quantity',
              displayName: '$$item.displayName',
              updatedAt: '$$item.updatedAt',
            },
          },
        },
      },
    },
  } satisfies PipelineStage.Project;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();

    const params = req.nextUrl.searchParams;
    const page = toPositiveInt(params.get('page'), 1);
    const limit = Math.min(toPositiveInt(params.get('limit'), DEFAULT_LIMIT), 100);
    const q = params.get('q') ?? '';
    const status = params.get('status') ?? 'issues';
    const service = parseService(params.get('service'));
    const risk = params.get('risk');

    const basePipeline = buildBasePipeline(q);
    const statusFilter = buildStatusFilter(status, service);
    const riskFilter = buildRiskFilter(risk);
    const filterStages: PipelineStage[] = [
      ...(statusFilter ? [statusFilter] : []),
      ...(riskFilter ? [riskFilter] : []),
    ];

    const facetStage = {
      $facet: {
        data: [
          ...filterStages,
          {
            $sort: {
              inventoryRiskScore: -1,
              availabilityIssue: -1,
              hasMismatch: -1,
              lastServiceUpdatedAt: -1,
              updatedAt: -1,
              variantObjectId: -1,
            },
          },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          projectItemStage(),
        ],
        total: [...filterStages, { $count: 'count' }],
        stats: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              mismatch: { $sum: { $cond: { if: '$hasMismatch', then: 1, else: 0 } } },
              availabilityIssue: {
                $sum: { $cond: { if: '$availabilityIssue', then: 1, else: 0 } },
              },
              fullyReserved: {
                $sum: { $cond: { if: '$fullyReserved', then: 1, else: 0 } },
              },
              overReserved: {
                $sum: {
                  $cond: { if: { $gt: ['$overReservedBy', 0] }, then: 1, else: 0 },
                },
              },
              quantityMismatch: {
                $sum: { $cond: { if: '$siteQuantityMismatch', then: 1, else: 0 } },
              },
              criticalRisk: {
                $sum: { $cond: { if: { $gte: ['$inventoryRiskScore', 100] }, then: 1, else: 0 } },
              },
              warningRisk: {
                $sum: {
                  $cond: {
                    if: {
                      $and: [
                        { $gt: ['$inventoryRiskScore', 0] },
                        { $lt: ['$inventoryRiskScore', 100] },
                      ],
                    },
                    then: 1,
                    else: 0,
                  },
                },
              },
              linked: {
                $sum: { $cond: { if: { $gt: ['$linkedServiceCount', 0] }, then: 1, else: 0 } },
              },
              unlinked: {
                $sum: { $cond: { if: { $eq: ['$linkedServiceCount', 0] }, then: 1, else: 0 } },
              },
              partial: {
                $sum: { $cond: { if: { $eq: ['$syncStatus', 'partial'] }, then: 1, else: 0 } },
              },
              digikalaMismatch: { $sum: { $cond: { if: '$digikalaMismatch', then: 1, else: 0 } } },
              snappMismatch: { $sum: { $cond: { if: '$snappMismatch', then: 1, else: 0 } } },
              basalaamMismatch: { $sum: { $cond: { if: '$basalaamMismatch', then: 1, else: 0 } } },
              digikalaLinked: {
                $sum: { $cond: { if: { $gt: ['$digikalaCount', 0] }, then: 1, else: 0 } },
              },
              snappLinked: {
                $sum: { $cond: { if: { $gt: ['$snappCount', 0] }, then: 1, else: 0 } },
              },
              basalaamLinked: {
                $sum: { $cond: { if: { $gt: ['$basalaamCount', 0] }, then: 1, else: 0 } },
              },
            },
          },
        ],
      },
    } as unknown as PipelineStage;

    const pipeline: PipelineStage[] = [...basePipeline, facetStage];

    const [result] = await ProductModel.aggregate(pipeline).option({
      allowDiskUse: true,
      maxTimeMS: 25_000,
    });

    const total = Number(result?.total?.[0]?.count ?? 0);
    const stats = result?.stats?.[0] ?? { total: 0, mismatch: 0, linked: 0, unlinked: 0 };

    return NextResponse.json({
      data: result?.data ?? [],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      stats: {
        total: Number(stats.total ?? 0),
        mismatch: Number(stats.mismatch ?? 0),
        availabilityIssue: Number(stats.availabilityIssue ?? 0),
        fullyReserved: Number(stats.fullyReserved ?? 0),
        overReserved: Number(stats.overReserved ?? 0),
        quantityMismatch: Number(stats.quantityMismatch ?? 0),
        criticalRisk: Number(stats.criticalRisk ?? 0),
        warningRisk: Number(stats.warningRisk ?? 0),
        linked: Number(stats.linked ?? 0),
        unlinked: Number(stats.unlinked ?? 0),
        partial: Number(stats.partial ?? 0),
        digikalaMismatch: Number(stats.digikalaMismatch ?? 0),
        snappMismatch: Number(stats.snappMismatch ?? 0),
        basalaamMismatch: Number(stats.basalaamMismatch ?? 0),
        digikalaLinked: Number(stats.digikalaLinked ?? 0),
        snappLinked: Number(stats.snappLinked ?? 0),
        basalaamLinked: Number(stats.basalaamLinked ?? 0),
      },
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.inventory-comparison.get',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'دریافت اطلاعات مقایسه موجودی ناموفق بود.');
  }
}

async function mapInBatches<T, R>(
  items: T[],
  size: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let index = 0; index < items.length; index += size) {
    const batch = items.slice(index, index + size);
    results.push(...(await Promise.all(batch.map(mapper))));
  }
  return results;
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'products:write');
    await connectMongoose();

    const body = await req.json().catch(() => ({}));
    const rawIds = Array.isArray(body?.variantIds) ? body.variantIds : [];
    const validIds = Array.from(
      new Set<string>(
        rawIds.map((id: unknown) => String(id)).filter((id: string) => Types.ObjectId.isValid(id)),
      ),
    );

    // Never mutate only the first N rows while reporting a response for the
    // whole selection. The browser batches large selections, and direct API
    // callers receive an explicit retryable contract error instead.
    if (validIds.length > MAX_SYNC_ITEMS) {
      return NextResponse.json(
        {
          ok: false,
          code: 'INVENTORY_SYNC_BATCH_TOO_LARGE',
          requested: rawIds.length,
          accepted: 0,
          maxBatchSize: MAX_SYNC_ITEMS,
          message: `در هر درخواست حداکثر ${MAX_SYNC_ITEMS.toLocaleString('fa-IR')} تنوع ارسال کنید؛ انتخاب بزرگ‌تر باید به چند batch تقسیم شود.`,
        },
        { status: 413 },
      );
    }
    const variantIds = validIds.map((id: string) => new Types.ObjectId(id));

    if (!variantIds.length) return jsonError(400, 'حداقل یک شناسه تنوع معتبر لازم است.');

    const rows = await ProductModel.aggregate([
      { $match: { 'variants._id': { $in: variantIds } } },
      { $unwind: '$variants' },
      { $match: { 'variants._id': { $in: variantIds } } },
      {
        $project: {
          _id: 0,
          variantId: { $toString: '$variants._id' },
          barcode: '$variants.barcode',
          stock: { $ifNull: ['$variants.inventory.quantity', 0] },
          baseQuantity: '$variants.inventory.baseQuantity',
          reservations: '$variants.inventory.reservations',
        },
      },
    ]);

    if (!rows.length) {
      return NextResponse.json(
        { ok: false, synced: 0, skipped: 0, message: 'تنوعی برای همگام‌سازی پیدا نشد.' },
        { status: 400 },
      );
    }

    // Push per variant resolving linked records by variantId OR barcode (each by
    // its OWN barcode), so records whose barcode drifted from the site after a
    // re-import still get set — a flat site-barcode fan-out missed them.
    const preparedRows = rows.map((row) => ({
      ...row,
      inventoryState: getSiteInventoryState({
        baseQuantity: row.baseQuantity ?? row.stock,
        availableQuantity: row.stock,
        reservations: row.reservations,
      }),
    }));
    // A row whose stored `quantity` disagrees with base − رزروها used to be
    // refused outright — which meant «اعمال» declined to act on exactly the rows
    // an operator opens this page to fix, and offered no way to fix them from
    // here. Available is DERIVED, not an independent number, so the disagreement
    // has one correct resolution: recompute it. Re-writing the same base through
    // the ledger does that atomically, and then the row is pushable.
    let repaired = 0;
    const repairErrors: { variantId: string; barcode: string; message: string }[] = [];
    for (const row of preparedRows) {
      if (!row.inventoryState.hasQuantityMismatch) continue;
      try {
        const nextAvailable = await setVariantBaseQuantity(
          row.variantId,
          row.inventoryState.baseQuantity,
          { reason: 'admin:inventory-comparison:repair-available' },
        );
        if (nextAvailable === undefined) continue;
        row.stock = nextAvailable;
        row.inventoryState = getSiteInventoryState({
          baseQuantity: row.inventoryState.baseQuantity,
          availableQuantity: nextAvailable,
          reservations: row.reservations,
        });
        repaired += 1;
      } catch (error) {
        repairErrors.push({
          variantId: String(row.variantId),
          barcode: typeof row.barcode === 'string' ? row.barcode : '',
          message: error instanceof Error ? error.message : 'ترمیم موجودی قابل‌فروش ناموفق بود.',
        });
      }
    }
    // Over-reservation is the one state we cannot derive our way out of (the
    // holds exceed the stock they are held against, so the base itself is
    // wrong). Pushing is still safe and still correct: available clamps to 0,
    // which under-sells rather than oversells, and a Digikala branch keeps its
    // own reserved units. So it is reported, not refused.
    const blockedResults = repairErrors.map((row) => ({
      variantId: row.variantId,
      barcode: row.barcode,
      status: 'failed' as const,
      attempted: 0,
      succeeded: 0,
      failed: 0,
      errors: [row.message],
    }));
    const repairedIds = new Set(repairErrors.map((row) => row.variantId));
    const syncResults = await mapInBatches(
      preparedRows.filter((row) => !repairedIds.has(String(row.variantId))),
      SYNC_CONCURRENCY,
      async (row) => {
        const barcode = typeof row.barcode === 'string' ? row.barcode : '';
        try {
          const summary = await syncLinkedVariantToServices(
            row.variantId,
            barcode,
            {
              stock: Number(row.stock ?? 0),
            },
            { force: true, allowSnapp: true },
          );
          const noTarget = summary.attempted === 0;
          const errors = noTarget
            ? ['هیچ اتصال قابل‌ارسالی برای این تنوع پیدا نشد؛ نگاشت و بارکد را بررسی کنید.']
            : summary.errors;
          const status = noTarget
            ? ('skipped' as const)
            : summary.failed > 0 && summary.succeeded > 0
              ? ('partial' as const)
              : summary.failed > 0
                ? ('failed' as const)
                : ('success' as const);
          return {
            variantId: String(row.variantId),
            barcode,
            status,
            attempted: summary.attempted,
            succeeded: summary.succeeded,
            failed: summary.failed,
            errors,
          };
        } catch (error) {
          return {
            variantId: String(row.variantId),
            barcode,
            status: 'failed' as const,
            attempted: 0,
            succeeded: 0,
            failed: 0,
            errors: [error instanceof Error ? error.message : 'خطای ناشناخته در همگام‌سازی'],
          };
        }
      },
    );
    const results = [...syncResults, ...blockedResults];

    const summary = results.reduce(
      (acc, s) => ({
        attempted: acc.attempted + s.attempted,
        succeeded: acc.succeeded + s.succeeded,
        failed: acc.failed + s.failed,
        errors: Array.from(
          new Set([
            ...acc.errors,
            ...s.errors.map((message) => `${s.barcode || s.variantId}: ${message}`),
          ]),
        ).slice(0, 20),
      }),
      { attempted: 0, succeeded: 0, failed: 0, errors: [] as string[] },
    );

    const skipped = results.filter((item) => item.status === 'skipped').length;
    const synced = results.filter((item) => item.status === 'success').length;
    const partial = results.filter((item) => item.status === 'partial').length;
    const failed = results.filter((item) => item.status === 'failed').length;
    const problemVariants = skipped + partial + failed;

    const overReserved = preparedRows
      .filter((row) => row.inventoryState.overReservedBy > 0)
      .map((row) => ({
        variantId: String(row.variantId),
        barcode: typeof row.barcode === 'string' ? row.barcode : '',
        overReservedBy: row.inventoryState.overReservedBy,
      }));

    const responseBody = {
      ok: problemVariants === 0,
      requested: rawIds.length,
      accepted: variantIds.length,
      processed: rows.length,
      truncated: false,
      synced,
      partial,
      failed,
      /** Rows whose stored قابل‌فروش was recomputed from base − رزروها before pushing. */
      repaired,
      /** Pushed conservatively (available clamps to 0) but the ledger needs a human. */
      overReserved,
      serviceRequests: summary.attempted,
      serviceSucceeded: summary.succeeded,
      serviceFailed: summary.failed,
      errors: summary.errors,
      skipped,
      results,
      message:
        summary.attempted === 0
          ? 'هیچ درخواستی به سرویس‌ها ارسال نشد.'
          : problemVariants > 0
            ? 'همگام‌سازی با خطا یا نتیجه ناقص تمام شد.'
            : 'همگام‌سازی با موفقیت انجام شد.',
    };

    logAuditLater({
      action: 'update',
      entity: 'inventoryComparison',
      entityLabel: 'همگام‌سازی موجودی پنل‌ها',
      summary: `همگام‌سازی موجودی ${rows.length} تنوع کالا با سرویس‌ها؛ ${synced} موفق، ${problemVariants} نیازمند بررسی`,
      actor: actorFromUser(user),
      changes: [
        { field: 'syncedVariants', after: synced },
        { field: 'problemVariants', after: problemVariants },
        { field: 'serviceSucceeded', after: summary.succeeded },
        { field: 'serviceFailed', after: summary.failed },
      ],
      ...requestContext(req),
      metadata: {
        requested: rawIds.length,
        variantIds: rows.map((row) => row.variantId),
        serviceRequests: summary.attempted,
        skipped,
        errors: summary.errors,
      },
      severity: problemVariants > 0 ? 'high' : 'medium',
    });

    return NextResponse.json(responseBody, {
      status: summary.succeeded > 0 ? 200 : summary.attempted === 0 ? 422 : 502,
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'sync',
      source: 'admin.inventory-comparison.sync',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'همگام‌سازی موجودی ناموفق بود.');
  }
}
