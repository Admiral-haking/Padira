import mongoose, { PipelineStage, Types } from 'mongoose';
import ProductModel, {
  type OfferModel,
  type ProductDocument,
  type SitePriceModel,
  VariantSchema,
} from '@/models/catalog/Product';
import ProductTypeModel from '@/models/catalog/ProductType';
import { currentSiteKey, normalizeSiteKey, SITE_KEYS } from '@/services/settings/siteScope';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED } from '@/config/padira';
import { getVendors } from '@/services/settings/vendorService';
import {
  syncLinkedVariantActivationToServices,
  syncLinkedVariantToServices,
} from '@/services/sync/service-stock';
import { normalizeStock } from '@/lib/stock';
import {
  getInventoryReservations,
  getInventoryBaseQuantity,
  computeSellableQuantity,
  hasSupportedInventoryPrecision,
  INVENTORY_DECIMAL_PLACES,
  INVENTORY_QUANTITY_EPSILON,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import { logErrorLater } from '@/observability/error-log';
import { inventoryRiskThresholds } from '@/services/inventory/inventory-risk';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';
import {
  marketplaceListedStockMongoExpression,
  marketplaceStockMismatchMongoExpression,
  marketplaceStockMongoExpression,
} from '@/lib/marketplace-stock';
import { getMarketplaceStockBuffer } from '@/services/settings/settingsService';
import { setUnmanagedVariantBaseQuantity } from '@/services/inventory/unmanaged-variant-stock';
import {
  assertHolooStockLimit,
  getHolooStockLimitConfig,
  getHolooStockLimitsForBarcodes,
} from '@/services/holoo/stock-limit';
import { revalidatePath, revalidateTag } from 'next/cache';
import { TAGS } from '@/lib/cache';
import { buildFlexibleSearchRegex } from '@/utils/text';
import { normalizeBarcodeInput } from '@/utils/barcode-input';
import {
  notifyProductPriceDropped,
  notifyProductRestocked,
} from '@/services/notifications/stockNotificationService';
import { recordPriceSnapshot } from './priceHistoryService';
import { effectiveUnitPrice } from './productService';
import { buildColorMap, canonicalizeColorInput, findColorAttribute } from './product-color';
import { summarizeMarketplaceConnections } from './marketplace-connection-state';
import {
  RESOLVED_OFFER_FIELD,
  RESOLVED_PRICE_FIELD,
  siteOfferExpr,
  sitePriceExpr,
} from './sitePricing';

// A product counts as in stock when any active variant has positive inventory.
function productHasStock(variants?: VariantSchema[]): boolean {
  return Boolean(
    variants?.some(
      (variant) => variant?.active !== false && Number(variant?.inventory?.quantity ?? 0) > 0,
    ),
  );
}

function maybeAlertManualStockChange(input: {
  variantId: unknown;
  barcode?: string;
  sku?: string;
  beforeBaseQuantity?: number;
  afterBaseQuantity?: number;
}) {
  if (process.env.NODE_ENV === 'test') return;
  const before = Number(input.beforeBaseQuantity);
  const after = Number(input.afterBaseQuantity);
  if (!Number.isFinite(before) || !Number.isFinite(after)) return;

  const delta = roundInventoryQuantity(after - before);
  const absoluteDelta = Math.abs(delta);
  const thresholds = inventoryRiskThresholds();
  const ratio = before > 0 ? absoluteDelta / before : absoluteDelta > 0 ? 1 : 0;
  if (
    absoluteDelta < thresholds.quantityMismatchAbsolute &&
    ratio < thresholds.quantityMismatchRatio
  ) {
    return;
  }

  const label = input.barcode || input.sku || String(input.variantId);
  const metadata = {
    variantId: String(input.variantId),
    barcode: input.barcode,
    sku: input.sku,
    beforeBaseQuantity: before,
    afterBaseQuantity: after,
    delta,
    absoluteDelta,
    ratio,
    reason: 'admin_manual_stock_change_outside_configured_threshold',
  };
  const message =
    `هشدار تغییر دستی بزرگ موجودی: ${label} از ${before} به ${after} تغییر کرد ` +
    `(اختلاف ${delta > 0 ? '+' : ''}${delta}).`;

  logErrorLater({
    level: 'warning',
    category: 'inventory',
    source: 'catalog.variant.manual-stock-change',
    message,
    metadata,
  });

  notifyAdminInventoryAlertLater({
    title: 'هشدار تغییر دستی بزرگ موجودی',
    dedupeKey: ['manual-stock-change', input.variantId, before, after].join(':'),
    payloadSummary: `${label} ${before}->${after}`,
    lines: [
      `کالا/بارکد: ${label}`,
      `موجودی اصلی قبل: ${before.toLocaleString('fa-IR')}`,
      `موجودی اصلی بعد: ${after.toLocaleString('fa-IR')}`,
      `اختلاف: ${delta > 0 ? '+' : ''}${delta.toLocaleString('fa-IR')}`,
      'اقدام پیشنهادی: علت تغییر را با فاکتور، WMS یا اصلاح دستی ثبت‌شده تطبیق دهید.',
    ],
  });
}

export type VariantQueryFilters = {
  fromUpdatedDate?: Date;
  /** 'active' | 'inactive' — omit for both. */
  active?: 'active' | 'inactive';
  /** 'instock' | 'outofstock' — omit for both. */
  stock?: 'instock' | 'outofstock';
  /** 'has' | 'none' — omit for both. */
  discount?: 'has' | 'none';
  /** 'has' | 'none' — omit for both. */
  stockMismatch?: 'has' | 'none';
  /** Any-of marketplace connection: 'dgk' | 'bsl' | 'snp' | 'none'. */
  connection?: ('dgk' | 'bsl' | 'snp' | 'none')[];
  priceMin?: number;
  priceMax?: number;
  discountMin?: number;
  discountMax?: number;
  /** Stable server-side ordering, applied before pagination. */
  sort?: 'updated-desc' | 'name-asc' | 'price-asc' | 'price-desc' | 'stock-asc' | 'stock-desc';
};

export const searchVariantsWithDisplayName = async (
  searchTerm: string,
  page = 1,
  limit = 20,
  filters: VariantQueryFilters | Date = {},
  idsOnly = false,
): Promise<any> => {
  // Back-compat: callers used to pass a bare Date as the 4th arg.
  const opts: VariantQueryFilters =
    filters instanceof Date ? { fromUpdatedDate: filters } : filters || {};
  const from_updated_date = opts.fromUpdatedDate;

  const skip = (page - 1) * limit;
  const searchRegex = buildFlexibleSearchRegex(searchTerm);
  const hasSearch = !!searchRegex;
  const searchMatch: PipelineStage.Match | null = searchRegex
    ? {
        $match: {
          $or: [
            { displayName: searchRegex },
            { 'variants.barcode': searchRegex },
            { 'variants.sku': searchRegex },
          ],
        },
      }
    : null;

  // ── Cheap per-variant filters (no $lookup needed) ─────────────────────────
  const variantMatch: Record<string, unknown> = {};
  if (opts.active === 'active') variantMatch['variants.active'] = { $ne: false };
  else if (opts.active === 'inactive') variantMatch['variants.active'] = false;
  if (opts.stock === 'instock') variantMatch['variants.inventory.quantity'] = { $gt: 0 };
  else if (opts.stock === 'outofstock')
    variantMatch['variants.inventory.quantity'] = { $not: { $gt: 0 } };
  // Price and discount filters run against the price THIS storefront sells at, so
  // the admin's filter agrees with its own catalogue. Mongo cannot match on a
  // computed fallback, so the resolved values are materialised first (below) and
  // matched by name. See services/catalog/sitePricing.ts.
  if (opts.discount === 'has') variantMatch[RESOLVED_OFFER_FIELD] = { $gt: 0 };
  else if (opts.discount === 'none') variantMatch[RESOLVED_OFFER_FIELD] = { $not: { $gt: 0 } };
  const priceRange: Record<string, number> = {};
  if (Number.isFinite(opts.priceMin)) priceRange.$gte = Number(opts.priceMin);
  if (Number.isFinite(opts.priceMax)) priceRange.$lte = Number(opts.priceMax);
  if (Object.keys(priceRange).length) variantMatch[RESOLVED_PRICE_FIELD] = priceRange;
  const discountRange: Record<string, number> = {};
  if (Number.isFinite(opts.discountMin)) discountRange.$gte = Number(opts.discountMin);
  if (Number.isFinite(opts.discountMax)) discountRange.$lte = Number(opts.discountMax);
  if (Object.keys(discountRange).length) variantMatch[RESOLVED_OFFER_FIELD] = discountRange;
  // Materialise the resolved price/offer only when a filter actually needs them.
  const needsResolvedValues =
    Object.keys(variantMatch).length > 0 || opts.sort === 'price-asc' || opts.sort === 'price-desc';
  const variantMatchStage: PipelineStage[] = needsResolvedValues
    ? [
        {
          $addFields: {
            [RESOLVED_PRICE_FIELD]: sitePriceExpr(undefined, '$variants'),
            [RESOLVED_OFFER_FIELD]: siteOfferExpr(undefined, '$variants'),
          },
        },
        { $match: variantMatch },
      ]
    : [];

  // ── Marketplace link lookups (used both for the `connection` filter and for
  // attaching dgk/bsl/snp to the returned rows). Reference the unwound variant
  // fields so the stage can run either before pagination (when filtering by
  // connection) or only on the page (otherwise). ──────────────────────────────
  // Two flavours of the same lookups: one referencing the unwound `$variants.*`
  // fields (used BEFORE projection, when we must filter by connection across the
  // whole set) and one referencing the projected `$_id`/`$barcode` (used AFTER
  // pagination on just the page — the original, efficient default).
  const connection = (opts.connection ?? []).filter(Boolean);
  const shouldLoadMarketplaceVendors = !idsOnly || connection.length > 0;
  let allowedVendorIdsByService: Record<'dgk' | 'bsl' | 'snp', Set<string>> | undefined;
  if (shouldLoadMarketplaceVendors) {
    const siteKey = currentSiteKey();
    const siteKeys =
      siteKey === SITE_KEYS.ghalbDovom ? [siteKey, SITE_KEYS.sarayeHamid] : [siteKey];
    const [dgkVendorRows, bslVendorRows, snpVendorRows] = await Promise.all(
      (['dgk', 'basalaam', 'snapp'] as const).map((service) =>
        Promise.all(siteKeys.map((key) => getVendors(service, key))).then((groups) =>
          groups.flat(),
        ),
      ),
    );
    allowedVendorIdsByService = {
      dgk: new Set(dgkVendorRows.map(String)),
      bsl: new Set(bslVendorRows.map(String)),
      snp: new Set(snpVendorRows.map(String)),
    };
  }
  const buildMarketplaceLookups = (
    idField: string,
    bcField: string,
    skuField: string,
  ): PipelineStage[] =>
    (['dgkvariants', 'bslvariants', 'snpvariants'] as const).map((from, i) => {
      const service = from === 'dgkvariants' ? 'dgk' : from === 'bslvariants' ? 'bsl' : 'snp';
      const allowedVendorIds = allowedVendorIdsByService?.[service];
      const vendorScope = allowedVendorIds
        ? [{ $in: ['$vendorId', Array.from(allowedVendorIds)] }]
        : [];
      return {
        $lookup: {
          from,
          let: {
            vid: `$${idField}`,
            vidText: {
              $convert: { input: `$${idField}`, to: 'string', onError: '', onNull: '' },
            },
            bc: `$${bcField}`,
            sku: `$${skuField}`,
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    ...vendorScope,
                    {
                      $or: [
                        { $eq: ['$variantId', '$$vid'] },
                        {
                          $eq: [
                            {
                              $convert: {
                                input: '$variantId',
                                to: 'string',
                                onError: '',
                                onNull: '',
                              },
                            },
                            '$$vidText',
                          ],
                        },
                        {
                          $and: [
                            { $ne: ['$$bc', null] },
                            { $ne: ['$$bc', ''] },
                            { $eq: ['$barcode', '$$bc'] },
                          ],
                        },
                        {
                          $and: [
                            { $ne: ['$$sku', null] },
                            { $ne: ['$$sku', ''] },
                            {
                              $or: [{ $eq: ['$barcode', '$$sku'] }, { $eq: ['$sku', '$$sku'] }],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
            { $sort: { updatedAt: -1, _id: -1 } },
            {
              $group: {
                _id: {
                  vendorId: '$vendorId',
                  barcode: '$barcode',
                  // Barcode is optional/not unique across some marketplace
                  // panels. Group by the marketplace's own listing id as
                  // well, otherwise rows from different panels collapse into
                  // one and the UI silently hides connected services.
                  marketplaceVariantId:
                    from === 'dgkvariants'
                      ? { $ifNull: ['$dgkVariantId', '$_id'] }
                      : from === 'bslvariants'
                        ? { $ifNull: ['$bslVariantId', '$_id'] }
                        : { $ifNull: ['$snpProductId', '$_id'] },
                },
                row: { $first: '$$ROOT' },
              },
            },
            { $replaceRoot: { newRoot: '$row' } },
          ],
          as: ['dgk', 'bsl', 'snp'][i],
        },
      } as PipelineStage;
    });
  const marketplaceLookupsPreProject = buildMarketplaceLookups(
    'variants._id',
    'variants.barcode',
    'variants.sku',
  );
  const marketplaceLookupsPostProject = buildMarketplaceLookups('_id', 'barcode', 'sku');

  const sizeGt0 = (f: string) => ({ $gt: [{ $size: { $ifNull: [`$${f}`, []] } }, 0] });
  const marketplaceSiteStockExpression = marketplaceStockMongoExpression(
    '$variants.inventory.quantity',
  );
  // Same accepted-state list the reconcile sweep and the comparison report use,
  // so the «اختلاف موجودی» filter cannot disagree with them about what drift is.
  const stockBuffer = getMarketplaceStockBuffer();
  // inventory.quantity is already the sellable quantity (base minus every
  // active reservation). Do not subtract Digikala reservations a second time.
  const otherMarketplaceStock = marketplaceSiteStockExpression;
  const mismatchExpression = {
    $or: [
      {
        $anyElementTrue: {
          $map: {
            input: { $ifNull: ['$dgk', []] },
            as: 'row',
            in: {
              $and: [
                { $ne: [{ $ifNull: ['$$row.active', true] }, false] },
                { $ne: [{ $ifNull: ['$$row.archived', false] }, true] },
                { $ne: [{ $ifNull: ['$$row.linkageIssue', false] }, true] },
                marketplaceStockMismatchMongoExpression({
                  actualExpression: {
                    $add: [
                      { $ifNull: ['$$row.quantity', 0] },
                      { $ifNull: ['$$row.warehouseStock', 0] },
                    ],
                  },
                  availableExpression: {
                    $add: [
                      marketplaceSiteStockExpression,
                      { $ifNull: ['$$row.warehouseStock', 0] },
                    ],
                  },
                  reservationExpressions: ['$$row.digikalaReservation', '$$row.sellerReservation'],
                  buffer: stockBuffer,
                }),
              ],
            },
          },
        },
      },
      {
        $anyElementTrue: {
          $map: {
            input: { $ifNull: ['$bsl', []] },
            as: 'row',
            in: {
              $and: [
                { $ne: [{ $ifNull: ['$$row.active', true] }, false] },
                { $ne: [{ $ifNull: ['$$row.archived', false] }, true] },
                { $ne: [{ $ifNull: ['$$row.linkageIssue', false] }, true] },
                marketplaceStockMismatchMongoExpression({
                  actualExpression: { $ifNull: ['$$row.quantity', 0] },
                  availableExpression: otherMarketplaceStock,
                  // Basalam rows are compared against the already-sellable site
                  // quantity. Adding the shared reservation ledger here would
                  // make this server filter disagree with getStockMismatchDetails
                  // (and hide the red rows that the table visibly marks).
                  reservationExpressions: [],
                  buffer: stockBuffer,
                }),
              ],
            },
          },
        },
      },
      {
        $anyElementTrue: {
          $map: {
            input: { $ifNull: ['$snp', []] },
            as: 'row',
            in: {
              $and: [
                { $ne: [{ $ifNull: ['$$row.active', true] }, false] },
                { $ne: [{ $ifNull: ['$$row.archived', false] }, true] },
                { $ne: [{ $ifNull: ['$$row.linkageIssue', false] }, true] },
                marketplaceStockMismatchMongoExpression({
                  actualExpression: { $ifNull: ['$$row.quantity', 0] },
                  availableExpression: otherMarketplaceStock,
                  // Snapp stock is also read as the current sellable quantity;
                  // do not subtract the shared reservation a second time here.
                  reservationExpressions: [],
                  buffer: stockBuffer,
                }),
              ],
            },
          },
        },
      },
    ],
  };
  const connectionMatchStage: PipelineStage[] = connection.length
    ? [
        {
          $match: {
            $expr: {
              $or: connection.map((c) =>
                c === 'none'
                  ? {
                      $and: [
                        { $eq: [{ $size: { $ifNull: ['$dgk', []] } }, 0] },
                        { $eq: [{ $size: { $ifNull: ['$bsl', []] } }, 0] },
                        { $eq: [{ $size: { $ifNull: ['$snp', []] } }, 0] },
                      ],
                    }
                  : sizeGt0(c),
              ),
            },
          },
        } as PipelineStage,
      ]
    : [];
  const stockMismatchMatchStage: PipelineStage[] =
    opts.stockMismatch === 'has'
      ? [{ $match: { $expr: mismatchExpression } } as PipelineStage]
      : opts.stockMismatch === 'none'
        ? // Aggregation $not takes an array containing one expression. Passing the
          // {$or: ...} object directly made this filter invalid or ineffective in
          // Mongo, so the UI could keep showing red rows after selecting "بدون اختلاف".
          [{ $match: { $expr: { $not: [mismatchExpression] } } } as PipelineStage]
        : [];

  const productTypeLookup: PipelineStage[] = [
    {
      $lookup: {
        from: 'producttypes',
        localField: 'productTypeId',
        foreignField: '_id',
        as: 'productType',
      },
    },
    { $unwind: { path: '$productType', preserveNullAndEmptyArrays: true } },
  ];

  const displayNameStage: PipelineStage = {
    $addFields: {
      displayName: {
        $let: {
          vars: {
            attrStrings: {
              $map: {
                input: {
                  $filter: {
                    input: '$variants.attributeValues',
                    as: 'attribute',
                    // Color has its own readable chip in the variants table.
                    // Keeping it out of displayName prevents the same value from
                    // being rendered twice (once in the title and once as a chip).
                    cond: { $ne: ['$$attribute.key', 'color'] },
                  },
                },
                as: 'attr',
                in: {
                  $cond: {
                    if: { $eq: ['$$attr.key', 'weightGrams'] },
                    then: null,
                    else: {
                      $let: {
                        vars: {
                          attributeDef: {
                            $first: {
                              $filter: {
                                input: { $ifNull: ['$productType.attributes', []] },
                                cond: { $eq: ['$$this.key', '$$attr.key'] },
                              },
                            },
                          },
                        },
                        in: {
                          $concat: [
                            { $ifNull: ['$$attributeDef.label', '$$attr.key'] },
                            ': ',
                            {
                              $cond: {
                                // Check if value is an object (color)
                                if: { $eq: [{ $type: '$$attr.value' }, 'object'] },
                                then: { $ifNull: ['$$attr.value.name', ''] },
                                else: { $toString: '$$attr.value' },
                              },
                            },
                          ],
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          in: {
            $cond: {
              if: {
                $eq: [
                  {
                    $size: {
                      $filter: {
                        input: '$$attrStrings',
                        cond: { $ne: ['$$this', null] },
                      },
                    },
                  },
                  0,
                ],
              },
              then: '$title',
              else: {
                $concat: [
                  '$title',
                  ' | ',
                  {
                    $reduce: {
                      input: {
                        $filter: {
                          input: '$$attrStrings',
                          cond: { $ne: ['$$this', null] },
                        },
                      },
                      initialValue: '',
                      in: {
                        $cond: {
                          if: { $eq: ['$$value', ''] },
                          then: '$$this',
                          else: { $concat: ['$$value', ', ', '$$this'] },
                        },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
      },
    },
  };

  const projectStage: PipelineStage = {
    $project: {
      _id: '$variants._id',
      sku: '$variants.sku',
      displayName: 1,
      price: '$variants.price',
      sitePrices: '$variants.sitePrices',
      offer: '$variants.offer',
      inventory: '$variants.inventory',
      minimumOrderQuantity: '$variants.minimumOrderQuantity',
      maximumOrderQuantity: '$variants.maximumOrderQuantity',
      mediaIds: '$variants.mediaIds',
      barcode: '$variants.barcode',
      active: '$variants.active',
      colorKey: '$variants.colorKey',
      colorName: '$variants.colorName',
      colorSwatches: '$variants.colorSwatches',
      colorFamily: '$variants.colorFamily',
      attributeValues: '$variants.attributeValues',
      productTypeAttributes: '$productType.attributes',
      createdAt: '$variants.createdAt',
      updatedAt: '$variants.updatedAt',
      dgk: 1,
      bsl: 1,
      snp: 1,
      product: {
        _id: '$_id',
        title: '$title',
        slug: '$slug',
        brand: '$brand',
        status: '$status',
      },
    },
  };

  const updatedAtMatch: PipelineStage[] = from_updated_date
    ? [{ $match: { updatedAt: { $gte: from_updated_date } } } as PipelineStage]
    : [];

  // Ordering matches the original (proven) shape: compute displayName, project to
  // a small per-variant doc, THEN sort/skip/limit, and attach the marketplace
  // links to just the page. Server-side filters are layered in: cheap per-variant
  // filters right after $unwind; the connection filter needs the marketplace
  // links first, so when it's active we run those lookups before the projection
  // and filter there (otherwise they stay page-only).
  const pipeline: PipelineStage[] = [
    ...updatedAtMatch,
    { $match: { 'variants.0': { $exists: true } } },
    { $unwind: '$variants' },
    ...variantMatchStage,
    ...productTypeLookup,
    displayNameStage,
    ...(searchMatch ? [searchMatch] : []),
    ...(connection.length || opts.stockMismatch
      ? [...marketplaceLookupsPreProject, ...connectionMatchStage, ...stockMismatchMatchStage]
      : []),
    idsOnly ? { $project: { _id: '$variants._id' } } : projectStage,
    {
      $sort:
        opts.sort === 'name-asc'
          ? { displayName: 1, _id: -1 }
          : opts.sort === 'price-asc'
            ? { [RESOLVED_PRICE_FIELD]: 1, _id: -1 }
            : opts.sort === 'price-desc'
              ? { [RESOLVED_PRICE_FIELD]: -1, _id: -1 }
              : opts.sort === 'stock-asc'
                ? { 'inventory.quantity': 1, _id: -1 }
                : opts.sort === 'stock-desc'
                  ? { 'inventory.quantity': -1, _id: -1 }
                  : { updatedAt: -1, _id: -1 },
    },
    { $skip: skip },
    { $limit: limit },
    ...(idsOnly || connection.length || opts.stockMismatch ? [] : marketplaceLookupsPostProject),
  ];

  // Count: only as heavy as the active filters require. With no per-variant
  // filter, search, or connection filter we can sum the variant array sizes
  // without unwinding the whole catalog. displayName is computed only when
  // searching; marketplace lookups only when filtering by connection.
  const needsUnwind =
    hasSearch ||
    connection.length > 0 ||
    variantMatchStage.length > 0 ||
    Boolean(opts.stockMismatch);
  const countPipeline: PipelineStage[] = needsUnwind
    ? [
        ...updatedAtMatch,
        { $match: { 'variants.0': { $exists: true } } },
        { $unwind: '$variants' },
        ...variantMatchStage,
        ...(hasSearch
          ? [...productTypeLookup, displayNameStage, searchMatch as PipelineStage]
          : []),
        ...(connection.length || opts.stockMismatch
          ? [...marketplaceLookupsPreProject, ...connectionMatchStage, ...stockMismatchMatchStage]
          : []),
        { $count: 'total' },
      ]
    : [
        ...updatedAtMatch,
        { $match: { 'variants.0': { $exists: true } } },
        { $group: { _id: null, total: { $sum: { $size: '$variants' } } } },
      ];

  // NOTE: do NOT chain .allowDiskUse() here — it was observed to make these
  // aggregations return ZERO rows in the running app (while countDocuments and a
  // plain aggregate returned the real data). The sort runs after projection on
  // small per-variant docs, so the in-memory sort limit isn't a concern anyway.
  let variants: any[];
  let countResult: any[];
  if (opts.stockMismatch) {
    // The mismatch filter is the most expensive variant query because it needs
    // all marketplace linkage lookups. Run the exact same filtered stream once
    // and derive both page data and total from one $facet; the previous code ran
    // the three lookups again for the count and could leave the UI spinning.
    const sortIndex = pipeline.findIndex((stage) => '$sort' in stage);
    const beforePagination = sortIndex >= 0 ? pipeline.slice(0, sortIndex) : pipeline;
    const pagination = sortIndex >= 0 ? pipeline.slice(sortIndex) : [];
    const facetRows = await ProductModel.aggregate([
      ...beforePagination,
      {
        $facet: {
          data: pagination,
          count: [{ $count: 'total' }],
        },
      } as unknown as PipelineStage,
    ]).option({ maxTimeMS: 10_000 });
    const facet = facetRows[0] ?? { data: [], count: [] };
    variants = Array.isArray(facet.data) ? facet.data : [];
    countResult = Array.isArray(facet.count) ? facet.count : [];
  } else {
    [variants, countResult] = await Promise.all([
      ProductModel.aggregate(pipeline),
      ProductModel.aggregate(countPipeline),
    ]);
  }

  // Marketplace rows are attached by the aggregation lookup using the local
  // variant id, barcode, and SKU. This keeps the catalogue read DB-only and
  // avoids the old second round of three per-page marketplace queries.
  if (!idsOnly && variants.length) {
    // Imported marketplace variants can carry an old English color key (for
    // example `black`) while the product type already has the canonical
    // Persian label, aliases and swatches. Resolve the display payload from
    // that database catalog before it reaches the admin table.
    for (const variant of variants) {
      const colorAttribute = findColorAttribute(
        Array.isArray(variant.productTypeAttributes) ? variant.productTypeAttributes : [],
      );
      if (!colorAttribute) {
        delete variant.productTypeAttributes;
        continue;
      }
      const rawColor =
        variant.colorKey ||
        variant.colorName ||
        (Array.isArray(variant.attributeValues)
          ? variant.attributeValues.find((entry: { key?: string }) => entry?.key === 'color')?.value
          : undefined);
      if (rawColor !== undefined && rawColor !== null && String(rawColor).trim()) {
        try {
          const canonical = canonicalizeColorInput(
            rawColor,
            colorAttribute,
            buildColorMap(colorAttribute),
            String(variant.sku ?? variant._id ?? 'unknown'),
          );
          if (!canonical) continue;
          variant.colorKey = canonical.colorKey;
          variant.colorName = canonical.colorName;
          variant.colorSwatches = canonical.colorSwatches;
          variant.colorFamily = canonical.colorFamily;
          if (typeof variant.displayName === 'string') {
            const rawLabel = String(rawColor).trim();
            if (rawLabel && rawLabel !== canonical.colorName) {
              variant.displayName = variant.displayName.split(rawLabel).join(canonical.colorName);
            }
          }
        } catch {
          // Keep the raw value visible when the product type has no matching
          // alias. Validation/edit flows still report the actionable error.
        }
      }
      delete variant.productTypeAttributes;
    }
    const allowed = allowedVendorIdsByService ?? {
      dgk: new Set<string>(),
      bsl: new Set<string>(),
      snp: new Set<string>(),
    };
    for (const variant of variants) {
      for (const field of ['dgk', 'bsl', 'snp'] as const) {
        // The aggregation lookup intentionally stays vendor-agnostic so it can
        // be reused by the connection filter. Before exposing rows to this
        // storefront, discard records owned by another site/vendor. Otherwise
        // a shared database can make a variant look connected to a panel that
        // is not configured for the current admin site.
        variant[field] = (Array.isArray(variant[field]) ? variant[field] : []).filter((row: any) =>
          allowed[field].has(String(row?.vendorId ?? '')),
        );
      }
      // This is a derived view of the rows already read from Mongo. Keeping it
      // beside the per-panel rows makes freshness and mapping state explicit to
      // the UI without triggering a provider request during catalogue reads.
      variant.marketplaceConnection = summarizeMarketplaceConnections({
        dgk: Array.isArray(variant.dgk) ? variant.dgk : [],
        bsl: Array.isArray(variant.bsl) ? variant.bsl : [],
        snp: Array.isArray(variant.snp) ? variant.snp : [],
      });
    }
  }

  const total = countResult[0]?.total || 0;
  if (idsOnly) {
    return {
      ids: variants.map((variant) => String(variant._id)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  const limits = await getHolooStockLimitsForBarcodes(
    variants.map((variant) => String(variant?.barcode || '')).filter(Boolean),
  );
  for (const variant of variants) {
    const barcode = String(variant?.barcode || '').trim();
    variant.holooStockLimit = barcode ? limits.get(barcode) : undefined;
    variant.marketplaceStockBuffer = stockBuffer;
  }

  return {
    data: variants,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/** Per-site price edit: `{ 'saraye-hamid': { amount: 120000, offer: 5000 } }`. */
export type SitePriceUpdates = Record<
  string,
  Partial<{ amount: number; costPrice: number; offer: number }>
>;

interface PatchVariantInput {
  variantId: Types.ObjectId | string;
  updates: Partial<{
    price: number;
    costPrice: number;
    quantity: number;
    offer: number;
    active: boolean;
    /** Storefront-specific prices, merged into `variants[].sitePrices`. */
    sitePrices: SitePriceUpdates;
    barcode?: string;
    /** Complete per-variant characteristics, edited from the variants table. */
    attributeValues?: Array<{ key: string; value: unknown }>;
    old_barcode?: string;
    stockChangeReason?: string;
    /** Re-push current available stock to linked marketplaces without changing site stock. */
    syncStock?: boolean;
    /** Optimistic concurrency token supplied by an editor that read this row. */
    expectedUpdatedAt?: string;
  }>;
}

type BarcodePatch = {
  /** The client intentionally sent the field, including an empty value to clear it. */
  requested: boolean;
  /** Undefined means the barcode should be removed rather than stored as an empty string. */
  value?: string;
};

function parseBarcodePatch(updates: PatchVariantInput['updates']): BarcodePatch {
  if (!Object.prototype.hasOwnProperty.call(updates, 'barcode')) return { requested: false };

  const raw = updates.barcode;
  if (raw === null || raw === undefined) return { requested: true };
  if (typeof raw !== 'string') throw new Error('بارکد باید به‌صورت متن وارد شود.');

  const value = normalizeBarcodeInput(raw);
  if (value.length > 128) throw new Error('بارکد نمی‌تواند بیشتر از ۱۲۸ کاراکتر باشد.');
  return { requested: true, value: value || undefined };
}

/**
 * Merge per-site edits into a variant's existing `sitePrices` array.
 *
 * Returns the WHOLE array: `variants.$.sitePrices` sits inside an array element, so
 * a positional update cannot reach into it. The array holds one entry per site, so
 * rewriting it is cheap, and doing it in one place keeps the merge auditable.
 */
export function mergeSitePrices(
  existing: SitePriceModel[] | undefined,
  updates: SitePriceUpdates,
  fallback: { amount: number; costPrice?: number; offer?: OfferModel },
): SitePriceModel[] {
  const byKey = new Map<string, SitePriceModel>();
  for (const entry of existing ?? []) {
    if (entry?.site) byKey.set(normalizeSiteKey(String(entry.site)), { ...entry });
  }

  for (const [rawSite, patch] of Object.entries(updates ?? {})) {
    const site = normalizeSiteKey(String(rawSite).trim());
    if (!site) continue;
    // A site with no entry yet starts from the base price, so an operator editing
    // only the offer does not accidentally reprice the item to 0.
    const current = byKey.get(site) ?? {
      site,
      amount: fallback.amount,
      costPrice: fallback.costPrice,
      offer: fallback.offer,
    };

    if (patch.amount !== undefined) {
      const amount = Number(patch.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new Error('قیمت هر سایت باید یک عدد معتبر و نامنفی باشد.');
      }
      current.amount = Math.round(amount);
    }
    if (patch.costPrice !== undefined) {
      const costPrice = Number(patch.costPrice);
      if (!Number.isFinite(costPrice) || costPrice < 0) {
        throw new Error('بهای تمام‌شده هر سایت باید یک عدد معتبر و نامنفی باشد.');
      }
      current.costPrice = Math.round(costPrice);
    }
    if (patch.offer !== undefined) {
      const offer = Number(patch.offer);
      if (!Number.isFinite(offer) || offer < 0) {
        throw new Error('تخفیف هر سایت باید یک عدد معتبر و نامنفی باشد.');
      }
      current.offer =
        offer > 0 ? { ...(current.offer ?? {}), amount: Math.round(offer) } : undefined;
    }
    if (current.offer && current.offer.amount > current.amount) {
      throw new Error('تخفیف هر سایت نمی‌تواند از قیمت همان سایت بیشتر باشد.');
    }

    byKey.set(site, current);
  }

  return Array.from(byKey.values());
}

export const patchVariant = async (input: PatchVariantInput, sync = false) => {
  const { variantId, updates } = input;

  // Build dynamic update object for the specific variant
  const updateObject: any = {};
  const unsetObject: Record<string, 1> = {};
  let normalizedAttributeValues: Array<{ key: string; value: unknown }> | undefined;
  const barcodePatch = parseBarcodePatch(updates);
  const syncStockOnly = updates.syncStock === true;
  const stockChangeReason =
    updates.quantity !== undefined ? String(updates.stockChangeReason ?? '').trim() : '';

  if (updates.attributeValues !== undefined) {
    if (!Array.isArray(updates.attributeValues)) {
      throw new Error('مشخصات واریانت باید به‌صورت فهرست ارسال شوند.');
    }
    const seen = new Set<string>();
    normalizedAttributeValues = updates.attributeValues
      .map((entry) => {
        const key = String(entry?.key ?? '').trim();
        if (!key) throw new Error('کلید مشخصهٔ واریانت نمی‌تواند خالی باشد.');
        if (seen.has(key)) throw new Error(`مشخصهٔ تکراری است: ${key}`);
        seen.add(key);
        return { key, value: entry.value };
      })
      .filter((entry) => entry.value !== undefined && entry.value !== null && entry.value !== '');
    if (normalizedAttributeValues.length > 32) {
      throw new Error('تعداد مشخصه‌های واریانت بیش از حد مجاز است.');
    }
    updateObject['variants.$.attributeValues'] = normalizedAttributeValues;
  }

  if (updates.price !== undefined) {
    updateObject[`variants.$.price.amount`] = updates.price;
  }
  if (updates.costPrice !== undefined) {
    const costPrice = Number(updates.costPrice);
    if (!Number.isFinite(costPrice) || costPrice < 0) {
      throw new Error('بهای تمام‌شده باید یک عدد معتبر و نامنفی باشد.');
    }
    updateObject[`variants.$.price.costPrice`] = Math.round(costPrice);
  }
  if (updates.quantity !== undefined) {
    if (!stockChangeReason) {
      throw new Error('برای تغییر دستی موجودی، ثبت دلیل الزامی است.');
    }
    const requestedQuantity = Number(updates.quantity);
    if (!Number.isFinite(requestedQuantity) || requestedQuantity < 0) {
      throw new Error('موجودی اصلی باید یک عدد معتبر و نامنفی باشد.');
    }
    if (!hasSupportedInventoryPrecision(requestedQuantity)) {
      throw new Error(
        `موجودی اصلی حداکثر می‌تواند ${INVENTORY_DECIMAL_PLACES} رقم اعشار داشته باشد.`,
      );
    }
    updates.quantity = normalizeStock(requestedQuantity);
  }
  if (barcodePatch.requested) {
    // Empty strings must be unset, not saved: a sparse unique index still
    // treats '' as a real duplicate value and used to make the second clear
    // operation fail mysteriously.
    if (barcodePatch.value) updateObject[`variants.$.barcode`] = barcodePatch.value;
    else unsetObject[`variants.$.barcode`] = 1;
  }
  if (updates.offer !== undefined) {
    updateObject[`variants.$.offer.amount`] = updates.offer;
  }
  if (updates.active !== undefined) {
    updateObject[`variants.$.active`] = Boolean(updates.active);
  }
  const currentProduct = await ProductModel.findOne(
    { 'variants._id': variantId },
    { variants: 1, productTypeId: 1 },
  ).lean();
  const currentVariant = currentProduct?.variants?.find(
    (v: VariantSchema) => v._id.toString() === variantId.toString(),
  );
  if (updates.attributeValues !== undefined && currentProduct?.productTypeId) {
    const productType = await ProductTypeModel.findById(currentProduct.productTypeId)
      .select({ attributes: 1 })
      .lean();
    const colorAttribute = findColorAttribute(productType?.attributes ?? []);
    const colorEntry = normalizedAttributeValues?.find(
      (entry) => entry.key === colorAttribute?.key,
    );
    if (colorAttribute && colorEntry) {
      const colorResult = canonicalizeColorInput(
        colorEntry.value,
        colorAttribute,
        buildColorMap(colorAttribute),
        currentVariant?.sku ?? String(variantId),
      );
      if (!colorResult) throw new Error('رنگ واریانت معتبر نیست.');
      colorEntry.value = colorResult.value;
      updateObject['variants.$.attributeValues'] = normalizedAttributeValues;
      updateObject['variants.$.colorKey'] = colorResult.colorKey;
      updateObject['variants.$.colorName'] = colorResult.colorName;
      updateObject['variants.$.colorSwatches'] = colorResult.colorSwatches;
      if (colorResult.colorFamily) updateObject['variants.$.colorFamily'] = colorResult.colorFamily;
    }
  }
  const expectedUpdatedAt = updates.expectedUpdatedAt?.trim();
  if (expectedUpdatedAt && currentVariant) {
    const actualUpdatedAt = new Date((currentVariant as any).updatedAt).toISOString();
    if (actualUpdatedAt !== expectedUpdatedAt) {
      throw new Error('این تنوع هم‌زمان توسط کاربر دیگری تغییر کرده است؛ صفحه را تازه کنید.');
    }
  }
  if (barcodePatch.value && currentProduct && currentVariant) {
    const duplicateInSameProduct = currentProduct.variants.some(
      (variant) =>
        variant._id.toString() !== variantId.toString() &&
        normalizeBarcodeInput(variant.barcode ?? '') === barcodePatch.value,
    );
    if (duplicateInSameProduct) {
      throw new Error(`کد حسابداری/بارکد تکراری است: ${barcodePatch.value}`);
    }

    const duplicateProduct = await ProductModel.findOne(
      {
        _id: { $ne: currentProduct._id },
        'variants.barcode': barcodePatch.value,
      },
      { title: 1 },
    ).lean();
    if (duplicateProduct) {
      throw new Error(
        `کد حسابداری/بارکد تکراری است: ${barcodePatch.value} قبلاً در محصول «${duplicateProduct.title}» ثبت شده است`,
      );
    }
  }
  if (updates.sitePrices && Object.keys(updates.sitePrices).length) {
    if (!currentVariant) throw new Error(`Variant with id ${variantId} not found`);
    // Base the merge on the values being written in this same patch, so editing the
    // base price and a site price together does not seed the site from a stale one.
    updateObject['variants.$.sitePrices'] = mergeSitePrices(
      currentVariant.sitePrices,
      updates.sitePrices,
      {
        amount: updates.price ?? currentVariant.price?.amount ?? 0,
        costPrice: updates.costPrice ?? currentVariant.price?.costPrice,
        offer:
          updates.offer !== undefined
            ? updates.offer > 0
              ? { ...(currentVariant.offer ?? {}), amount: updates.offer }
              : undefined
            : currentVariant.offer,
      },
    );
  }
  if (updates.quantity !== undefined && currentVariant) {
    const trackingUnit = currentVariant.inventory?.trackingUnit;
    if (
      (trackingUnit === 'unit' || trackingUnit === 'pair') &&
      !Number.isInteger(updates.quantity)
    ) {
      throw new Error('برای واحد «عدد/جفت»، موجودی اصلی باید عدد صحیح باشد.');
    }
    const reservations = getInventoryReservations(currentVariant.inventory);
    const reservedTotal = roundInventoryQuantity(
      PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED
        ? (reservations.site ?? 0)
        : (reservations.site ?? 0) +
            (reservations.digikala ?? 0) +
            (reservations.snapp ?? 0) +
            (reservations.basalaam ?? 0),
    );
    if (updates.quantity + INVENTORY_QUANTITY_EPSILON < reservedTotal) {
      throw new Error(
        `موجودی اصلی نمی‌تواند کمتر از مجموع رزرو فعال (${reservedTotal.toLocaleString('fa-IR')}) باشد.`,
      );
    }
  }
  // The «موجودی» field is the ORIGINAL stock (موجودی اصلی / baseQuantity). Available
  // (`quantity`, what marketplaces sell) is derived as base − all reservations. We
  // must persist baseQuantity too: the reservation sync recomputes quantity from
  // baseQuantity, so writing quantity alone was silently reverted on the next sync.
  let computedAvailableStock: number | undefined;
  if (updates.quantity !== undefined) {
    const limitBarcode = barcodePatch.requested ? barcodePatch.value : currentVariant?.barcode;
    if (!PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
      const limitConfig = await getHolooStockLimitConfig();
      if (limitConfig.source === 'holoo') {
        await assertHolooStockLimit(limitBarcode, updates.quantity);
      }
    }
  }

  const hasSet = Object.keys(updateObject).length > 0;
  const hasUnset = Object.keys(unsetObject).length > 0;
  const mongoUpdate = {
    ...(hasSet ? { $set: updateObject } : {}),
    ...(hasUnset ? { $unset: unsetObject } : {}),
  };

  let result: ProductDocument | null | undefined;
  if (updates.quantity !== undefined) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        result =
          hasSet || hasUnset
            ? await ProductModel.findOneAndUpdate({ 'variants._id': variantId }, mongoUpdate, {
                new: true,
                runValidators: true,
                session,
              })
            : await ProductModel.findOne({ 'variants._id': variantId }).session(session).exec();
        if (!result) throw new Error(`Variant with id ${variantId} not found`);

        computedAvailableStock = await setUnmanagedVariantBaseQuantity(
          variantId,
          updates.quantity!,
          {
            session,
            reason: `admin:catalog-variant-patch:${stockChangeReason.slice(0, 180)}`,
          },
        );
        if (computedAvailableStock === undefined) {
          throw new Error(`Variant with id ${variantId} not found`);
        }
        result = await ProductModel.findOne({ 'variants._id': variantId }).session(session).exec();
        if (!result) throw new Error(`Variant with id ${variantId} not found`);
      });
    } finally {
      await session.endSession();
    }
  } else {
    result =
      hasSet || hasUnset
        ? await ProductModel.findOneAndUpdate({ 'variants._id': variantId }, mongoUpdate, {
            new: true,
            runValidators: true,
          })
        : await ProductModel.findOne({ 'variants._id': variantId });
    if (!result) throw new Error(`Variant with id ${variantId} not found`);
  }

  if (!result) throw new Error(`Variant with id ${variantId} not found`);

  // Find and return the updated variant
  const updatedVariant = result.variants.find(
    (v: VariantSchema) => v._id.toString() === variantId.toString(),
  );
  if (updates.quantity !== undefined && currentVariant && updatedVariant) {
    maybeAlertManualStockChange({
      variantId,
      barcode: updatedVariant.barcode || currentVariant.barcode,
      sku: updatedVariant.sku || currentVariant.sku,
      beforeBaseQuantity: getInventoryBaseQuantity(currentVariant.inventory),
      afterBaseQuantity: getInventoryBaseQuantity(updatedVariant.inventory),
    });
  }

  let stockSync: Awaited<ReturnType<typeof syncLinkedVariantToServices>> | undefined;
  let activationSync: Awaited<ReturnType<typeof syncLinkedVariantActivationToServices>> | undefined;
  if (sync && !PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
    const resolvedBarcode = String(updatedVariant?.barcode || updatedVariant?.sku || '').trim();
    // Target the linked marketplace records (by variantId OR barcode) and push
    // each with its own barcode, so records whose barcode drifted from the
    // site (e.g. after a re-import) still get updated.
    // Push the AVAILABLE amount (base − reservations), not the raw base the operator
    // typed, so other platforms reflect the sellable قابل‌فروش count (e.g. base 30،
    // رزرو 20 → 10 pushed). The reserved platform keeps showing its own total.
    const stock =
      computedAvailableStock !== undefined
        ? computedAvailableStock
        : syncStockOnly
          ? computeSellableQuantity({
              baseQuantity: getInventoryBaseQuantity(updatedVariant?.inventory),
              reservations: getInventoryReservations(updatedVariant?.inventory),
            })
          : undefined;
    // Site price is the storefront price. Do not propagate it to marketplaces from
    // the generic variant editor; marketplace prices must be changed explicitly
    // through marketplace controls/discount targets so operators do not overwrite
    // Digikala/Snapp/Basalam by accident.
    if (stock !== undefined) {
      stockSync = await syncLinkedVariantToServices(
        variantId,
        resolvedBarcode,
        { stock },
        { allowSnapp: true },
      );
    }
    if (updates.active !== undefined) {
      activationSync = await syncLinkedVariantActivationToServices(
        variantId,
        resolvedBarcode,
        Boolean(updates.active),
      );
    }
  }
  // Fire back-in-stock alerts when the product transitions from fully
  // out-of-stock to having stock. Fire-and-forget so it never blocks the patch.
  if (updates.quantity !== undefined) {
    const wasInStock = productHasStock(currentProduct?.variants as VariantSchema[] | undefined);
    const nowInStock = productHasStock(result.variants);
    if (!wasInStock && nowInStock) {
      void notifyProductRestocked({
        productId: result._id,
        productTitle: result.title,
        productSlug: result.slug,
      });
    }
  }
  if (
    updates.price !== undefined ||
    updates.offer !== undefined ||
    updates.costPrice !== undefined ||
    updates.sitePrices !== undefined
  ) {
    const previousFinalPrice = currentVariant
      ? effectiveUnitPrice(currentVariant as VariantSchema)
      : null;
    const nextFinalPrice = updatedVariant
      ? effectiveUnitPrice(updatedVariant as VariantSchema)
      : null;
    // Snapshot the new effective price whenever it actually changes (up or down)
    // so the product page can show a real price trend (backlog item 15).
    if (
      nextFinalPrice !== null &&
      Number.isFinite(nextFinalPrice) &&
      nextFinalPrice > 0 &&
      nextFinalPrice !== previousFinalPrice
    ) {
      void recordPriceSnapshot({
        productId: result._id,
        variantId,
        sku: updatedVariant?.sku,
        price: nextFinalPrice,
      });
    }
    if (
      previousFinalPrice !== null &&
      nextFinalPrice !== null &&
      Number.isFinite(previousFinalPrice) &&
      Number.isFinite(nextFinalPrice) &&
      nextFinalPrice > 0 &&
      nextFinalPrice < previousFinalPrice
    ) {
      void notifyProductPriceDropped({
        productId: result._id,
        variantId,
        productTitle: result.title,
        productSlug: result.slug,
        currentPrice: nextFinalPrice,
      });
    }
  }

  revalidateTag(TAGS.PRODUCT_LIST);
  revalidateTag(TAGS.PRODUCT(result.slug));
  revalidatePath('/');

  return {
    product: result,
    variant: updatedVariant,
    stockSync,
    activationSync,
  };
};
