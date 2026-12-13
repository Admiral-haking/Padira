import { PipelineStage, Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';

import { bslVariantPriceUpdate, bslVariantUpdate } from '@/services/basalaam/updateVarinat';
import BslVariantModel from '@/models/basalaam/variants';
import ProductModel from '@/models/catalog/Product';
import MarketplaceStockPushJobModel, {
  ensureMarketplaceStockPushJobIndexes,
} from '@/models/inventory/MarketplaceStockPushJob';
import { updateDgkPriceById } from '@/services/digikala/price-update';
import { applyDgkActivation } from '@/services/digikala/activation';
import {
  updateDgkActivationById,
  updateDgkVariantStockById,
} from '@/services/digikala/veriant-update';
import DgkVariantModel from '@/models/digikala/variants';
import { connectMongoose } from '@/lib/mongoose';
import { getVendors } from '@/services/settings/vendorService';
import { snpSyncPrice, snpSyncStock } from '@/services/snapp/sync-stock';
import {
  isSnappAdminMutationAllowed,
  isSnappAutomaticSyncEnabled,
} from '@/services/snapp/automatic-sync-policy';
import {
  canRunMarketplaceInventorySync,
  isExternalMarketplaceStockAutoRestoreEnabled,
} from '@/services/settings/settingsService';
export { canRunMarketplaceInventorySync };
import SnapVariantModel from '@/models/snapp/variants';
import { mapConcurrent, PUSH_CONCURRENCY } from '@/sync/concurrency';
import {
  assertHolooStockLimit,
  getHolooStockLimitsForBarcodes,
} from '@/services/holoo/stock-limit';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
  INVENTORY_DECIMAL_PLACES,
  inventoryQuantitiesEqual,
  normalizeInventoryQuantity,
  normalizeInventoryReservationQuantity,
  roundInventoryQuantity,
  toMarketplaceStockQuantity,
} from '@/lib/inventory-state';
import {
  applyMarketplaceSafetyBuffer,
  marketplaceStockMismatchMongoExpression,
  marketplaceStockMongoExpression,
  toMarketplaceListedStockQuantity,
} from '@/lib/marketplace-stock';
import { logErrorLater } from '@/observability/error-log';
import { getMarketplaceStockBuffer } from '@/services/settings/settingsService';
import { setVariantDigikalaReservation } from '@/services/inventory/variant-inventory-state';
import {
  normalizeMarketplacePriceToman,
  normalizeMarketplaceStock,
} from '@/services/marketplace/validation';
import {
  marketplaceErrorDetails,
  marketplaceResponseMessage,
} from '@/services/marketplace/adapter-contract';
import {
  recordVariantSyncOutboundLater,
  recordVariantSyncPendingLater,
  type SyncPayloadService,
  type SyncOperationState,
} from '@/services/sync/variant-sync-payload';
import { resolveStockSyncOutcome } from '@/services/sync/stock-sync-outcome';
import {
  hasVerifiedStockReadback,
  isPendingStockFailure,
  stockPayloadFingerprint,
} from '@/services/sync/stock-sync-contract';
import { runMarketplaceTarget } from '@/services/sync/marketplace-target-limiter';
import {
  planMarketplaceResyncTargets,
  type MarketplaceResyncTargetResult,
} from '@/services/sync/marketplace-resync-planner';
import { isTerminalMarketplaceStockPushError } from '@/services/digikala/listing-state';
import { runMarketplaceTargetCallsSequentially } from '@/services/sync/marketplace-target-calls';
import {
  shouldApplyStockReconciliation,
  type StockReconciliationOptions,
} from '@/services/sync/stock-reconciliation-policy';
import {
  PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED,
  padiraCatalogSyncMessage,
} from '@/config/padira';

const STOCK_PUSH_LOCK_MS = 2 * 60 * 1000;
const STOCK_PUSH_MAX_SERIAL_LOOPS = 8;
const STOCK_PUSH_PENDING_BACKOFF_MS = 30 * 1000;

export type SyncStockProps = {
  barcode: string;
  stock: number;
}[];

export type SyncPriceProps = {
  barcode: string;
  price: number;
}[];

export type SyncServiceSummary = {
  attempted: number;
  succeeded: number;
  failed: number;
  /** Provider request completed but read-back is not yet authoritative. */
  pending?: number;
  errors: string[];
  skippedReason?: string;
  /** Number of discrepancies observed without mutating a marketplace. */
  observed?: number;
  mutationMode?: 'observe' | 'apply';
  targetResults?: MarketplaceResyncTargetResult[];
  serviceResults?: Record<
    string,
    {
      status: 'succeeded' | 'pending' | 'failed';
      operationState: SyncOperationState;
      service: SyncPayloadService;
      vendorId: string;
      barcode: string;
      error?: string;
    }
  >;
};

function disabledPadiraCatalogSyncSummary(): SyncServiceSummary {
  return {
    attempted: 0,
    succeeded: 0,
    failed: 0,
    errors: [],
    skippedReason: padiraCatalogSyncMessage(),
  };
}

function normalizeStockPayload(variants: SyncStockProps): SyncStockProps {
  return variants
    .map(({ barcode, stock }) => ({
      barcode: barcode?.trim(),
      stock: normalizeMarketplaceStock(stock),
    }))
    .filter((variant) => !!variant.barcode);
}

function normalizePricePayload(variants: SyncPriceProps): SyncPriceProps {
  return variants
    .map(({ barcode, price }) => ({
      barcode: barcode?.trim(),
      price: normalizeMarketplacePriceToman(price),
    }))
    .filter((variant) => !!variant.barcode);
}

function getSettledError(reason: unknown) {
  if (reason && typeof reason === 'object') {
    const error = reason as {
      message?: unknown;
      status?: unknown;
      code?: unknown;
      data?: unknown;
      response?: { status?: unknown; data?: unknown };
    };
    const status = error.status ?? error.response?.status;
    const body = error.data ?? error.response?.data;
    const collect = (value: unknown): string[] => {
      if (value === null || value === undefined) return [];
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return [String(value)];
      }
      if (Array.isArray(value)) return value.flatMap(collect);
      if (typeof value === 'object') {
        return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) =>
          collect(item).map((message) => `${key}: ${message}`),
        );
      }
      return [];
    };
    const detail = Array.from(new Set(collect(body)))
      .slice(0, 12)
      .join(' | ');
    const base = error.message ? String(error.message) : 'sync_request_failed';
    return [
      status ? `HTTP ${status}` : '',
      error.code ? `کد ${String(error.code)}` : '',
      detail || base,
    ]
      .filter(Boolean)
      .join(' — ');
  }
  if (typeof reason === 'string') return reason;
  return 'sync_request_failed';
}

async function settleSyncTasks(tasks: Promise<unknown>[]): Promise<SyncServiceSummary> {
  if (!tasks.length) return { attempted: 0, succeeded: 0, failed: 0, errors: [] };
  return summarizeSettled(await Promise.allSettled(tasks));
}

function summarizeSettled(
  results: PromiseSettledResult<unknown>[],
  options: { requireReadback?: boolean } = {},
): SyncServiceSummary {
  const rejected = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );
  const unverified = options.requireReadback
    ? results.filter(
        (result) => result.status === 'fulfilled' && !hasVerifiedStockReadback(result.value),
      ).length
    : 0;
  const errors = rejected
    .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    .map((result) => getSettledError(result.reason));
  const pending =
    rejected.filter(
      (result) =>
        result.reason &&
        typeof result.reason === 'object' &&
        ((result.reason as { syncOutcome?: unknown }).syncOutcome === 'pending' ||
          isPendingStockFailure(marketplaceErrorDetails(result.reason).code)),
    ).length + unverified;
  const allErrors = [
    ...errors,
    ...Array.from({ length: unverified }, () => 'marketplace_readback_pending'),
  ];
  return {
    attempted: results.length,
    succeeded: results.length - allErrors.length,
    failed: Math.max(0, allErrors.length - pending),
    pending,
    errors: Array.from(new Set(allErrors)).slice(0, 8),
  };
}

function mergeSummaries(list: SyncServiceSummary[]): SyncServiceSummary {
  return list.reduce<SyncServiceSummary>(
    (acc, s) => ({
      attempted: acc.attempted + s.attempted,
      succeeded: acc.succeeded + s.succeeded,
      failed: acc.failed + s.failed,
      pending: (acc.pending ?? 0) + (s.pending ?? 0),
      errors: Array.from(new Set([...acc.errors, ...s.errors])).slice(0, 8),
    }),
    { attempted: 0, succeeded: 0, failed: 0, pending: 0, errors: [] },
  );
}

type LinkedMarketplaceRow = {
  vendorId?: string;
  barcode?: string;
  variantId?: unknown;
  active?: boolean;
  archived?: boolean;
  linkageIssue?: string;
};

type LinkedDgkRow = LinkedMarketplaceRow & {
  dgkVariantId?: number;
  sellerReservation?: number;
  digikalaReservation?: number;
  warehouseStock?: number;
};

function keyForMarketplaceRow(service: string, row: LinkedMarketplaceRow) {
  return `${service}:${String(row.vendorId || '')}:${String(row.barcode || '').trim()}`;
}

/** Total units held by a Digikala row. These units must be removed from every
 * other marketplace, while the Digikala row that owns the hold keeps its full
 * site stock. */
export function dgkRowReservation(row: {
  digikalaReservation?: unknown;
  sellerReservation?: unknown;
}) {
  return normalizeInventoryReservationQuantity(
    [row.digikalaReservation, row.sellerReservation].reduce<number>((total, value) => {
      const parsed = Number(value);
      return total + (Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
    }, 0),
  );
}

/**
 * Digikala's reservation is shared between seller rows.  Only seller-specific
 * reservations are additive; summing the shared field once per row makes the
 * other marketplaces receive an artificially low stock target.
 */
export function aggregateDigikalaReservationsForStock(
  rows: Array<{ digikalaReservation?: unknown; sellerReservation?: unknown }>,
) {
  const shared = rows.reduce(
    (maximum, row) =>
      Math.max(maximum, normalizeInventoryReservationQuantity(row.digikalaReservation)),
    0,
  );
  const independent = rows.reduce(
    (total, row) => total + normalizeInventoryReservationQuantity(row.sellerReservation),
    0,
  );
  return normalizeInventoryReservationQuantity(shared + independent);
}

// Digikala receives the remaining seller stock after reservations assigned to
// earlier rows in the deterministic queue. The row's own reservation is kept in
// the marketplace reservation ledger; adding it here would double-count it and
// turn a stock of 1 with reservation 1 into an invalid stock of 2.
//
// `siteStock` arrives ALREADY buffered (the safety hold is applied once, at the
// entry to the push), hence buffer 0 here — applying it again would hold back two
// units instead of one.
// Exported for unit tests.
export function computeDgkSellerStock(
  siteStock: number,
  reservationsBeforeRow: unknown,
  _rowReservation: unknown,
) {
  return toMarketplaceStockQuantity(
    Math.max(
      0,
      toMarketplaceStockQuantity(siteStock) -
        normalizeInventoryReservationQuantity(reservationsBeforeRow),
    ),
  );
}

export function computeOtherMarketplaceStock(
  siteStock: number,
  dgkReservations: unknown,
  channelReservation: unknown = 0,
) {
  return toMarketplaceStockQuantity(
    Math.max(
      0,
      toMarketplaceStockQuantity(siteStock) -
        normalizeInventoryReservationQuantity(dgkReservations) -
        normalizeInventoryReservationQuantity(channelReservation),
    ),
  );
}

/**
 * Compute the seller stock for one Digikala listing deterministically. The
 * caller supplies reservations already allocated to earlier listings; this
 * listing gets its own reservation back, while later listings receive the
 * remaining sellable quantity.
 */
export function computeDgkSequentialStock(
  siteStock: number,
  reservationsBeforeRow: unknown,
  rowReservation: unknown = 0,
) {
  return computeDgkSellerStock(siteStock, reservationsBeforeRow, rowReservation);
}

type ResolvedLinkedRows<T> = {
  rows: T[];
  /** Listing keys we refused to push because the mapping is ambiguous. */
  blocked: string[];
};

/**
 * The marketplace listings this variant owns.
 *
 * Two rules, both learned the hard way:
 *
 * 1. A row that names a DIFFERENT variant belongs to that variant, whatever its
 *    barcode says — matching on barcode alone put one variant's stock on
 *    another's listing.
 * 2. variantId-linked rows and barcode-linked rows are UNIONED, not ranked. The
 *    old code returned only the variantId matches whenever any existed, so a
 *    second vendor whose row was linked by barcode alone silently never received
 *    stock — while the variants page and the comparison report (which join on
 *    variantId OR barcode) kept showing it as out of sync forever, and pressing
 *    «اعمال» could never fix it.
 *
 * Ambiguity is now scoped to the one listing key that is actually ambiguous
 * instead of dropping the whole variant across every platform, and it is
 * reported so the caller can count it as a failure rather than a silent skip.
 */
function resolveLinkedRows<T extends LinkedMarketplaceRow>(
  service: 'dgk' | 'bsl' | 'snp',
  rows: T[],
  variantId: unknown,
  trimmedBarcode: string | undefined,
): ResolvedLinkedRows<T> {
  const variantIdText = variantId ? String(variantId) : '';
  const candidates = rows.filter((row) => {
    if (!row.vendorId || !String(row.barcode || '').trim()) return false;
    const rowVariantId = row.variantId ? String(row.variantId) : '';
    if (rowVariantId) return rowVariantId === variantIdText;
    return !!trimmedBarcode && String(row.barcode || '').trim() === trimmedBarcode;
  });

  const groups = new Map<string, T[]>();
  for (const row of candidates) {
    const key = keyForMarketplaceRow(service, row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }

  // What actually addresses a push. Digikala is updated by `dgkVariantId`, so
  // rows with different ids are different listings. Basalam and Snapp are updated
  // by (vendorId, barcode) — the group key itself — so duplicate rows there are
  // the SAME listing described twice and one call covers all of them.
  const pushTargetKey = (row: T) =>
    service === 'dgk' ? String((row as { dgkVariantId?: unknown }).dgkVariantId ?? '') : '';

  const resolved: T[] = [];
  const blocked: string[] = [];
  for (const [key, group] of groups) {
    if (group.length === 1) {
      resolved.push(group[0]);
      continue;
    }

    // Rows this variant EXPLICITLY owns (they carry its variantId) are not
    // ambiguous, however many of them there are: they are all listings of this
    // product and every one of them must carry its stock. Refusing to choose
    // meant refusing to update ANY of them, which is strictly worse than the
    // old behaviour of updating one — a variant with two Digikala listings
    // simply stopped receiving stock, which is what took production down.
    const owned = group.filter((row) => row.variantId && String(row.variantId) === variantIdText);
    const distinctTargets = (rows: T[]) => {
      const seen = new Map<string, T>();
      for (const row of rows) if (!seen.has(pushTargetKey(row))) seen.set(pushTargetKey(row), row);
      return [...seen.values()];
    };
    if (owned.length > 0) {
      resolved.push(...distinctTargets(owned));
      continue;
    }

    // Nothing here names our variant, so these are barcode matches only. If they
    // all address the same endpoint it makes no difference which we take.
    const targets = distinctTargets(group);
    if (targets.length === 1) {
      resolved.push(targets[0]);
      continue;
    }

    // Several unowned listings behind one barcode: we genuinely cannot tell which
    // belongs to this variant, and guessing would put one variant's stock on
    // another's listing.
    blocked.push(key);
    console.warn('marketplace linked-row fanout blocked', {
      service,
      key,
      variantId: variantIdText || undefined,
      barcode: trimmedBarcode,
      matches: group.map((row) => ({
        vendorId: row.vendorId,
        variantId: row.variantId ? String(row.variantId) : undefined,
        barcode: String(row.barcode || '').trim(),
      })),
    });
  }
  return { rows: resolved, blocked };
}

/** One vendor's bounded per-variant push run, summarized. */
async function runVendorPush<T>(
  items: T[],
  fn: (item: T) => Promise<unknown>,
): Promise<SyncServiceSummary> {
  return summarizeSettled(await mapConcurrent(items, PUSH_CONCURRENCY, fn), {
    requireReadback: true,
  });
}

/** Wrap a single-call vendor push (e.g. Snapp's batch endpoint) as a summary. */
async function runSingleCall(call: Promise<unknown>): Promise<SyncServiceSummary> {
  try {
    const result = await call;
    if (!hasVerifiedStockReadback(result)) {
      return {
        attempted: 1,
        succeeded: 0,
        pending: 1,
        failed: 0,
        errors: ['marketplace_readback_pending'],
      };
    }
    return { attempted: 1, succeeded: 1, failed: 0, errors: [] };
  } catch (error) {
    const pending = isPendingStockFailure(marketplaceErrorDetails(error).code);
    return {
      attempted: 1,
      succeeded: 0,
      pending: pending ? 1 : 0,
      failed: pending ? 0 : 1,
      errors: [getSettledError(error)],
    };
  }
}

async function updateDgkStockSafelyByBarcode(vendorId: string, barcode: string, stock: number) {
  const rows = await DgkVariantModel.find(
    { vendorId, barcode },
    { dgkVariantId: 1, variantId: 1, barcode: 1, sellerReservation: 1, digikalaReservation: 1 },
  ).lean();
  if (!rows.length) {
    // A missing mapping is not a successful no-op. Returning here made the
    // aggregate sync report green while Digikala never received the quantity.
    throw new Error(`دیجی‌کالا: نگاشت بارکد پیدا نشد (${vendorId}/${barcode})`);
  }
  if (rows.length > 1) {
    throw new Error(
      `dgk stock update blocked: ambiguous barcode mapping for ${vendorId}/${barcode}`,
    );
  }
  const rowReservation = dgkRowReservation(rows[0]);
  return updateDgkVariantStockById(
    vendorId,
    Number(rows[0].dgkVariantId),
    computeDgkSellerStock(stock, rowReservation, rowReservation),
  );
}

async function updateDgkPriceSafelyByBarcode(vendorId: string, barcode: string, price: number) {
  const rows = await DgkVariantModel.find(
    { vendorId, barcode },
    { dgkVariantId: 1, variantId: 1, barcode: 1 },
  ).lean();
  if (!rows.length) return;
  if (rows.length > 1) {
    throw new Error(
      `dgk price update blocked: ambiguous barcode mapping for ${vendorId}/${barcode}`,
    );
  }
  return updateDgkPriceById(vendorId, Number(rows[0].dgkVariantId), price);
}

/**
 * Flat barcode fan-out: push these quantities to every vendor of every service.
 *
 * `pushLinkedVariantToServicesDirect` is the preferred path (it resolves the
 * actual linked rows and keeps the outbox). This one survives for callers that
 * only hold barcodes — so it applies the SAME outward-facing rules here rather
 * than being the one door that skips them.
 */
export async function syncServiceStock(variants: SyncStockProps): Promise<SyncServiceSummary> {
  await connectMongoose();

  const buffer = getMarketplaceStockBuffer();
  const rawPayload = normalizeStockPayload(variants);
  const payload: SyncStockProps = [];
  const errors: string[] = [];
  for (const item of rawPayload) {
    const stock = applyMarketplaceSafetyBuffer(item.stock, buffer);
    try {
      await assertHolooStockLimit(item.barcode, stock);
      payload.push({ ...item, stock });
    } catch (error) {
      errors.push(getSettledError(error));
    }
  }
  if (!payload.length)
    return { attempted: errors.length, succeeded: 0, failed: errors.length, errors };

  const [dgkVendors, bslVendors, snpVendors] = await Promise.all([
    getVendors('dgk'),
    getVendors('basalaam'),
    isSnappAutomaticSyncEnabled() ? getVendors('snapp') : Promise.resolve<string[]>([]),
  ]);

  // Vendors run in parallel (independent rate limits); within each vendor the
  // per-variant pushes are bounded so one account isn't hammered into 429s.
  const summary = mergeSummaries(
    await Promise.all([
      ...dgkVendors.map((vendorId) =>
        runVendorPush(payload, ({ barcode, stock }) =>
          updateDgkStockSafelyByBarcode(vendorId, barcode, stock),
        ),
      ),
      ...bslVendors.map((vendorId) =>
        runVendorPush(payload, ({ barcode, stock }) => bslVariantUpdate(vendorId, barcode, stock)),
      ),
      ...snpVendors.map((vendorId) =>
        runSingleCall(
          snpSyncStock(
            vendorId,
            payload.map(({ barcode, stock }) => ({ sku: barcode, stock })),
          ),
        ),
      ),
    ]),
  );

  return {
    ...summary,
    attempted: summary.attempted + errors.length,
    failed: summary.failed + errors.length,
    errors: Array.from(new Set([...summary.errors, ...errors])).slice(0, 8),
  };
}

export async function syncServicePrice(variants: SyncPriceProps): Promise<SyncServiceSummary> {
  await connectMongoose();

  const payload = normalizePricePayload(variants);
  if (!payload.length) return { attempted: 0, succeeded: 0, failed: 0, errors: [] };

  const [dgkVendors, bslVendors, snpVendors] = await Promise.all([
    getVendors('dgk'),
    getVendors('basalaam'),
    isSnappAutomaticSyncEnabled() ? getVendors('snapp') : Promise.resolve<string[]>([]),
  ]);

  return mergeSummaries(
    await Promise.all([
      ...dgkVendors.map((vendorId) =>
        runVendorPush(payload, ({ barcode, price }) =>
          updateDgkPriceSafelyByBarcode(vendorId, barcode, price),
        ),
      ),
      ...bslVendors.map((vendorId) =>
        runVendorPush(payload, ({ barcode, price }) =>
          bslVariantPriceUpdate(vendorId, barcode, price),
        ),
      ),
      ...snpVendors.map((vendorId) =>
        runSingleCall(
          snpSyncPrice(
            vendorId,
            payload.map(({ barcode, price }) => ({ sku: barcode, price })),
          ),
        ),
      ),
    ]),
  );
}

export type StockDiscrepancy = {
  variantId: string;
  barcode: string;
  stock: number;
};

/**
 * Find linked variants whose marketplace cached quantity differs from the site
 * stock. The periodic back-sync only pushes recently-updated variants, so any
 * drift (orders, earlier failed pushes, marketplace-side edits) lingers as a
 * permanent discrepancy. This surfaces those so they can be reconciled.
 *
 * Legacy lock flags are not part of the discrepancy predicate. Risk handling
 * is warning-only and a stale metadata flag must not hide a real mismatch.
 */
export async function findStockDiscrepancies(limit = 200): Promise<StockDiscrepancy[]> {
  await connectMongoose();

  const buffer = getMarketplaceStockBuffer();
  const rows = await ProductModel.aggregate([
    { $match: { 'variants.0': { $exists: true } } },
    { $unwind: '$variants' },
    {
      $addFields: {
        siteStock: marketplaceStockMongoExpression('$variants.inventory.quantity'),
        barcodeText: { $ifNull: ['$variants.barcode', ''] },
      },
    },
    { $match: { barcodeText: { $ne: '' } } },
    // Match marketplace records on variantId OR barcode. A bare variantId join
    // silently drops every record whose variantId went stale after a catalog
    // re-import, so those variants were never seen as out-of-sync and never
    // reconciled. barcode is the stable key the push itself uses.
    ...(['dgkvariants', 'bslvariants', 'snpvariants'] as const).map(
      (from, i) =>
        ({
          $lookup: {
            from,
            let: { vid: '$variants._id', bc: '$barcodeText' },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $or: [{ $eq: ['$variantId', '$$vid'] }, { $eq: ['$barcode', '$$bc'] }],
                  },
                },
              },
              ...(from === 'dgkvariants'
                ? [
                    {
                      $project: {
                        quantity: { $ifNull: ['$quantity', 0] },
                        sellerReservation: { $ifNull: ['$sellerReservation', 0] },
                        digikalaReservation: { $ifNull: ['$digikalaReservation', 0] },
                        warehouseStock: { $ifNull: ['$warehouseStock', 0] },
                        active: { $ifNull: ['$active', true] },
                        archived: { $ifNull: ['$archived', false] },
                        linkageIssue: { $ifNull: ['$linkageIssue', null] },
                      },
                    },
                  ]
                : []),
            ],
            as: ['dgk', 'bsl', 'snp'][i],
          },
        }) as PipelineStage.Lookup,
    ),
    {
      $addFields: {
        serviceCount: { $add: [{ $size: '$dgk' }, { $size: '$bsl' }, { $size: '$snp' }] },
        // Digikala reservations remain visible on Digikala, but are withheld
        // from the other marketplaces to prevent the same unit being offered
        // twice. This mirrors the outbound push calculation above.
        totalDgkReservation: {
          $sum: {
            $map: {
              input: '$dgk',
              as: 'd',
              in: {
                $add: [
                  { $max: [{ $ifNull: ['$$d.sellerReservation', 0] }, 0] },
                  { $max: [{ $ifNull: ['$$d.digikalaReservation', 0] }, 0] },
                ],
              },
            },
          },
        },
        hasMismatch: {
          $or: [
            {
              // A reserved Digikala row is consistent in EITHER state: still listing the
              // reserved units (siteStock + reservation) or having pulled them (siteStock).
              // Only a value outside that band is a real discrepancy — otherwise reserved
              // rows were flagged forever and re-pushed every run. The buffered twins come
              // from the same helper the UI uses, so a configured safety buffer no longer
              // makes every linked variant look like permanent drift.
              $anyElementTrue: {
                $map: {
                  input: '$dgk',
                  as: 's',
                  in: {
                    $and: [
                      { $ne: ['$$s.active', false] },
                      { $ne: ['$$s.archived', true] },
                      { $eq: ['$$s.linkageIssue', null] },
                      marketplaceStockMismatchMongoExpression({
                        actualExpression: '$$s.quantity',
                        availableExpression: '$siteStock',
                        reservationExpressions: [
                          '$$s.sellerReservation',
                          '$$s.digikalaReservation',
                        ],
                        buffer,
                      }),
                    ],
                  },
                },
              },
            },
            {
              $anyElementTrue: {
                $map: {
                  input: '$bsl',
                  as: 's',
                  in: marketplaceStockMismatchMongoExpression({
                    actualExpression: '$$s.quantity',
                    availableExpression: '$siteStock',
                    buffer,
                  }),
                },
              },
            },
            {
              $anyElementTrue: {
                $map: {
                  input: '$snp',
                  as: 's',
                  in: marketplaceStockMismatchMongoExpression({
                    actualExpression: '$$s.quantity',
                    availableExpression: '$siteStock',
                    buffer,
                  }),
                },
              },
            },
          ],
        },
      },
    },
    { $match: { serviceCount: { $gt: 0 }, hasMismatch: true } },
    {
      $project: {
        _id: 0,
        variantId: { $toString: '$variants._id' },
        barcode: '$barcodeText',
        stock: '$siteStock',
      },
    },
    { $limit: Math.max(1, limit) },
  ]);

  const mapped = rows.map((row) => ({
    variantId: String(row.variantId),
    barcode: String(row.barcode),
    stock: Number(row.stock) || 0,
  }));
  const limits = await getHolooStockLimitsForBarcodes(mapped.map((row) => row.barcode));
  return mapped.map((row) => ({
    ...row,
    stock:
      limits.get(row.barcode)?.max !== undefined
        ? Math.min(row.stock, limits.get(row.barcode)!.max as number)
        : row.stock,
  }));
}

/**
 * Observe standing marketplace stock discrepancies. The worker is deliberately
 * read-only here: a provider-side edit must be shown to an operator instead of
 * being silently overwritten with the site's previous value. A repair command
 * may opt in explicitly with `{ apply: true }` after reviewing its mapping.
 */
export async function reconcileStockDiscrepancies(
  limit = 200,
  options: StockReconciliationOptions = {},
): Promise<SyncServiceSummary> {
  const apply = shouldApplyStockReconciliation(options);
  const payload = await findStockDiscrepancies(limit);
  if (!payload.length)
    return {
      attempted: 0,
      succeeded: 0,
      failed: 0,
      errors: [],
      observed: 0,
      mutationMode: 'observe',
    };

  if (!apply || !(await isExternalMarketplaceStockAutoRestoreEnabled())) {
    return {
      attempted: 0,
      succeeded: 0,
      failed: 0,
      errors: [],
      observed: payload.length,
      mutationMode: 'observe',
    };
  }

  const results = await mapConcurrent(payload, PUSH_CONCURRENCY, (row) =>
    syncLinkedVariantToServices(row.variantId, row.barcode, { stock: row.stock }),
  );
  const fulfilled = results
    .filter(
      (result): result is PromiseFulfilledResult<SyncServiceSummary> =>
        result.status === 'fulfilled',
    )
    .map((result) => result.value);
  const rejectedErrors = results
    .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    .map((result) => getSettledError(result.reason));
  const summary = mergeSummaries(fulfilled);
  return {
    ...summary,
    attempted: summary.attempted + rejectedErrors.length,
    failed: summary.failed + rejectedErrors.length,
    errors: Array.from(new Set([...summary.errors, ...rejectedErrors])).slice(0, 8),
    observed: payload.length,
    mutationMode: 'apply',
  };
}

function shouldUseStockPushOutbox(
  variantId: unknown,
  payload: { stock?: number; price?: number },
  options: { exclude?: ('dgk' | 'bsl' | 'snp')[]; force?: boolean; allowSnapp?: boolean },
) {
  return (
    !!normalizeVariantObjectId(variantId) &&
    payload.stock !== undefined &&
    payload.price === undefined &&
    (options.exclude?.length ?? 0) === 0
  );
}

function summaryFromError(error: unknown): SyncServiceSummary {
  const pending =
    (error &&
      typeof error === 'object' &&
      (error as { syncOutcome?: unknown }).syncOutcome === 'pending') ||
    isPendingStockFailure(marketplaceErrorDetails(error).code);
  return {
    attempted: 1,
    succeeded: 0,
    failed: pending ? 0 : 1,
    pending: pending ? 1 : 0,
    errors: [getSettledError(error)],
  };
}

async function processQueuedStockPush(
  variantId: Types.ObjectId,
  options: {
    allowSnapp?: boolean;
    onTargetCount?: (total: number) => void;
    onTargetUpdate?: (result: MarketplaceResyncTargetResult) => void | Promise<void>;
  } = {},
): Promise<SyncServiceSummary> {
  await ensureMarketplaceStockPushJobIndexes();
  const lockOwner = randomUUID();

  let latestSummary: SyncServiceSummary = { attempted: 0, succeeded: 0, failed: 0, errors: [] };
  for (let loop = 0; loop < STOCK_PUSH_MAX_SERIAL_LOOPS; loop += 1) {
    const now = new Date();
    const lockUntil = new Date(now.getTime() + STOCK_PUSH_LOCK_MS);
    const job = await MarketplaceStockPushJobModel.findOneAndUpdate(
      {
        variantId,
        status: { $in: ['pending', 'failed'] },
        $or: [
          { lockedUntil: { $exists: false } },
          { lockedUntil: null },
          { lockedUntil: { $lte: now } },
        ],
        $and: [
          {
            $or: [
              { nextAttemptAt: { $exists: false } },
              { nextAttemptAt: null },
              { nextAttemptAt: { $lte: now } },
            ],
          },
        ],
      },
      {
        $set: { status: 'processing', lockedUntil: lockUntil, lockOwner, lastAttemptAt: now },
        $inc: { attemptCount: 1 },
      },
      { new: true },
    )
      .lean()
      .exec();

    if (!job) return latestSummary;

    // Preserve an explicit zero. Replacing it with the current site quantity
    // made a failed/decreasing job silently push the old marketplace stock
    // again, so Digikala never reached its supported deactivation path.
    const stock = Number(job.stock);
    const barcode = typeof job.barcode === 'string' ? job.barcode : undefined;
    const summary = await pushLinkedVariantToServicesDirect(
      variantId,
      barcode,
      { stock },
      { stockIsFinal: true, ...options },
    ).catch(summaryFromError);
    latestSummary = summary;

    const current = await MarketplaceStockPushJobModel.findOne({ _id: job._id }).lean().exec();
    if (!current) return summary;

    const nowAfterPush = new Date();
    if (Number(current.version) !== Number(job.version)) {
      await MarketplaceStockPushJobModel.updateOne(
        { _id: job._id, status: 'processing', lockOwner },
        {
          $set: {
            status: 'pending',
            lastSummary: summary,
            errorMessages: summary.errors,
          },
          $unset: { lockedUntil: '', lockOwner: '', nextAttemptAt: '' },
        },
      ).exec();
      continue;
    }

    await MarketplaceStockPushJobModel.updateOne(
      { _id: job._id, version: job.version, status: 'processing', lockOwner },
      {
        $set: {
          // A no-op is not a successful delivery. It usually means the
          // mapping disappeared or an adapter returned before making an
          // upstream request. Keeping it pending/failed prevents a false
          // green status and makes the row eligible for diagnosis/retry.
          status:
            summary.attempted === 0 || summary.failed > 0
              ? summary.errors.some((error) => isTerminalMarketplaceStockPushError(error))
                ? 'quarantined'
                : 'failed'
              : (summary.pending ?? 0) > 0
                ? 'pending'
                : 'applied',
          lastSummary:
            summary.attempted === 0
              ? {
                  ...summary,
                  failed: Math.max(1, summary.failed),
                  errors: Array.from(
                    new Set([...summary.errors, 'marketplace_push_no_request']),
                  ).slice(0, 8),
                }
              : summary,
          errorMessages:
            summary.attempted === 0
              ? Array.from(new Set([...summary.errors, 'marketplace_push_no_request'])).slice(0, 8)
              : summary.errors,
          nextAttemptAt:
            (summary.pending ?? 0) > 0 && summary.failed === 0
              ? new Date(nowAfterPush.getTime() + STOCK_PUSH_PENDING_BACKOFF_MS)
              : null,
          ...(summary.attempted === 0 || summary.failed > 0 || (summary.pending ?? 0) > 0
            ? {}
            : {
                // This counter represents consecutive failures, not lifetime
                // attempts. A successful delivery breaks the streak; otherwise
                // one later transient error can falsely trigger fail-closed.
                attemptCount: 0,
                lastAppliedAt: nowAfterPush,
                lastAppliedVersion: job.version,
                lastAppliedStock: stock,
              }),
        },
        $unset: { lockedUntil: '', lockOwner: '' },
      },
    ).exec();
    return summary;
  }

  return {
    attempted: Math.max(1, latestSummary.attempted),
    succeeded: latestSummary.succeeded,
    failed: latestSummary.failed + 1,
    errors: Array.from(
      new Set([...latestSummary.errors, 'marketplace_stock_push_outbox_loop_limit']),
    ).slice(0, 8),
  };
}

async function enqueueAndProcessLinkedVariantStockPush(
  variantId: unknown,
  siteBarcode: string | undefined,
  stock: number,
  force = false,
  options: {
    allowSnapp?: boolean;
    onTargetCount?: (total: number) => void;
    onTargetUpdate?: (result: MarketplaceResyncTargetResult) => void | Promise<void>;
  } = {},
): Promise<SyncServiceSummary> {
  const variantObjectId = normalizeVariantObjectId(variantId);
  if (!variantObjectId) {
    return pushLinkedVariantToServicesDirect(variantId, siteBarcode, { stock }, options);
  }

  const lockKey = variantObjectId.toString();
  const activeLocks = stockPushContext.getStore();
  const reentrant = activeLocks?.has(lockKey) ?? false;
  const previous = stockPushLocks.get(lockKey);
  if (previous && !reentrant) await previous.catch(() => undefined);

  const run = stockPushContext.run(new Set([...(activeLocks ?? []), lockKey]), async () => {
    await connectMongoose();
    await ensureMarketplaceStockPushJobIndexes();
    const now = new Date();
    const stockTarget = applyMarketplaceSafetyBuffer(stock, getMarketplaceStockBuffer());
    const desiredFingerprint = stockPayloadFingerprint({
      variantId: variantObjectId.toString(),
      barcode: siteBarcode,
      stock: stockTarget,
    });
    const existingJob = await MarketplaceStockPushJobModel.findOne(
      { variantId: variantObjectId },
      {
        status: 1,
        stock: 1,
        lastAppliedStock: 1,
        lastSummary: 1,
        desiredFingerprint: 1,
        nextAttemptAt: 1,
      },
    )
      .lean()
      .exec();
    if (
      !force &&
      existingJob?.status === 'applied' &&
      Number(existingJob.stock) === stockTarget &&
      Number(existingJob.lastAppliedStock) === stockTarget &&
      existingJob.lastSummary &&
      typeof existingJob.lastSummary === 'object' &&
      Number((existingJob.lastSummary as any).attempted ?? 0) > 0
    ) {
      return existingJob.lastSummary as SyncServiceSummary;
    }
    if (
      !force &&
      existingJob?.status === 'pending' &&
      existingJob.desiredFingerprint === desiredFingerprint &&
      existingJob.nextAttemptAt &&
      new Date(existingJob.nextAttemptAt).getTime() > now.getTime() &&
      existingJob.lastSummary &&
      typeof existingJob.lastSummary === 'object'
    ) {
      return existingJob.lastSummary as SyncServiceSummary;
    }
    // A deterministic provider rejection is quarantined by the worker. Do not
    // requeue it from every normal inventory event; only an explicit manual
    // force may retry after the operator has fixed the listing in Digikala.
    if (!force && existingJob?.status === 'quarantined') {
      return (
        (existingJob.lastSummary as SyncServiceSummary | undefined) ?? {
          attempted: 1,
          succeeded: 0,
          failed: 1,
          errors: ['marketplace_stock_push_quarantined'],
        }
      );
    }
    const desiredStateChanged = existingJob?.desiredFingerprint !== desiredFingerprint;
    const shouldBumpVersion = force || desiredStateChanged;
    const queuedJob = await MarketplaceStockPushJobModel.findOneAndUpdate(
      { variantId: variantObjectId },
      {
        $set: {
          barcode: siteBarcode?.trim() || undefined,
          stock: stockTarget,
          desiredFingerprint,
          nextAttemptAt: null,
          errorMessages: [],
        },
        ...(shouldBumpVersion ? { $inc: { version: 1 } } : {}),
        $setOnInsert: { attemptCount: 0, status: 'pending' },
      },
      { new: true, upsert: true },
    )
      .lean()
      .exec();
    await MarketplaceStockPushJobModel.updateOne(
      {
        variantId: variantObjectId,
        $or: [
          { status: { $ne: 'processing' } },
          { lockedUntil: { $exists: false } },
          { lockedUntil: null },
          { lockedUntil: { $lte: now } },
        ],
      },
      { $set: { status: 'pending', nextAttemptAt: null } },
    ).exec();

    // A nested push for this same variant only records the newest target. The
    // outer owner will observe the version change and process it next.
    if (reentrant) return { attempted: 0, succeeded: 0, failed: 0, errors: [] };

    const summary = await processQueuedStockPush(variantObjectId, options);
    if (summary.attempted > 0 || !queuedJob) return summary;

    // Another PM2 worker may own the current processing lock. Wait for the
    // version we just queued instead of returning a misleading empty success.
    // The same variant can be owned by another PM2 instance while a
    // marketplace request is in flight. Twenty seconds was shorter than a
    // legitimate rate-limited/read-back cycle and produced a false failure.
    for (let attempt = 0; attempt < 240; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const completed = await MarketplaceStockPushJobModel.findOne(
        { variantId: variantObjectId, version: { $gte: queuedJob.version } },
        { status: 1, version: 1, lastSummary: 1 },
      )
        .lean()
        .exec();
      if (!completed || completed.version < queuedJob.version) continue;
      if (completed.status === 'processing' || completed.status === 'pending') continue;
      if (completed.lastSummary && typeof completed.lastSummary === 'object') {
        return completed.lastSummary as SyncServiceSummary;
      }
      break;
    }
    return {
      attempted: 1,
      succeeded: 0,
      failed: 1,
      errors: ['marketplace_stock_push_wait_timeout'],
    };
  });
  stockPushLocks.set(lockKey, run);
  try {
    return await run;
  } finally {
    if (stockPushLocks.get(lockKey) === run) stockPushLocks.delete(lockKey);
  }
}

/**
 * How many failed attempts make a decrease "stuck" rather than a transient blip.
 * One failed decrease is already an oversell window: the marketplace may still
 * be listing more than we hold. Report and retry the target immediately; do not
 * freeze the local variant.
 */
export const STOCK_PUSH_FAIL_CLOSED_ATTEMPTS = 1;

// A manual resend can arrive while the previous push for the same variant is
// still talking to a marketplace. Keep those pushes in order in each app
// process; otherwise the second request may only update the outbox version and
// return before the marketplace call for the newest stock has run.
const stockPushLocks = new Map<string, Promise<SyncServiceSummary>>();
const stockPushContext = new AsyncLocalStorage<Set<string>>();

export type StuckStockDecrease = {
  variantId: string;
  barcode?: string;
  /** What we are trying to list. */
  target: number;
  /** What the marketplaces last accepted, when known. */
  lastApplied?: number;
  attemptCount: number;
  errors: string[];
};

/**
 * Pushes that repeatedly failed to LOWER a marketplace listing.
 *
 * This is the only push failure that can cause an oversell: the channel is still
 * advertising stock we no longer have. A failed increase merely under-sells, so it
 * is deliberately excluded — treating it as critical would freeze healthy listings.
 *
 * A job that has never applied (`lastAppliedStock` unset) counts only when it is
 * driving the listing to zero, which is the out-of-stock case we must not miss.
 */
export async function findStuckStockDecreases(limit = 200): Promise<StuckStockDecrease[]> {
  await connectMongoose();
  const rows = await MarketplaceStockPushJobModel.find({
    status: 'failed',
    attemptCount: { $gte: STOCK_PUSH_FAIL_CLOSED_ATTEMPTS },
    $or: [
      { $expr: { $lt: ['$stock', '$lastAppliedStock'] } },
      { lastAppliedStock: { $exists: false }, stock: { $lte: 0 } },
      { lastAppliedStock: null, stock: { $lte: 0 } },
    ],
  })
    .sort({ updatedAt: 1 })
    .limit(Math.max(1, Math.min(1000, Math.floor(limit))))
    .lean()
    .exec();

  return rows.map((row) => ({
    variantId: String(row.variantId),
    barcode: typeof row.barcode === 'string' ? row.barcode : undefined,
    target: Number(row.stock ?? 0),
    lastApplied:
      typeof row.lastAppliedStock === 'number' ? Number(row.lastAppliedStock) : undefined,
    attemptCount: Number(row.attemptCount ?? 0),
    errors: Array.isArray(row.errorMessages) ? row.errorMessages.slice(0, 3) : [],
  }));
}

/**
 * Legacy entry point retained for the scheduler contract.
 *
 * A stuck marketplace decrease is a risk signal, not a permission to change the
 * site's sellability or to re-send the provider mutation. The normal outbox is
 * reserved for pushes that were explicitly caused by a site-side change; this
 * automatic safety sweep is observation-only so a provider-side edit cannot be
 * silently overwritten on every scheduler tick.
 */
export async function retryStuckStockDecreases(stuck: StuckStockDecrease[]): Promise<{
  frozen: number;
  requeued: number;
  observed: number;
  mutationMode: 'observe';
  errors: string[];
}> {
  return {
    frozen: 0,
    requeued: 0,
    observed: stuck.length,
    mutationMode: 'observe',
    errors: [],
  };
}

/** @deprecated Kept for older scheduler imports; this is warning/retry-only. */
export const freezeStuckStockDecreases = retryStuckStockDecreases;

export async function processPendingMarketplaceStockPushes(
  limit = 50,
): Promise<SyncServiceSummary> {
  await connectMongoose();
  await ensureMarketplaceStockPushJobIndexes();
  const now = new Date();
  // A crashed worker must not leave a variant permanently invisible to the
  // queue. Only leases that have actually expired are reclaimed.
  await MarketplaceStockPushJobModel.updateMany(
    {
      status: 'processing',
      lockedUntil: { $lte: now },
    },
    {
      $set: { status: 'pending' },
      $unset: { lockedUntil: '', lockOwner: '' },
    },
  ).exec();
  // Repair historical false-success jobs created by the old no-op mapping
  // path. They were marked applied without sending any marketplace request.
  await MarketplaceStockPushJobModel.updateMany(
    {
      status: 'applied',
      'lastSummary.attempted': 0,
      'lastSummary.succeeded': 0,
      'lastSummary.failed': 0,
    },
    { $set: { status: 'pending' }, $unset: { lockedUntil: '', lockOwner: '' } },
  ).exec();
  // Stop legacy failed jobs that already contain a deterministic listing-state
  // rejection. They were created before `quarantined` existed and otherwise
  // keep hammering the same locked Digikala variant on every worker cycle.
  const terminalPattern =
    /digikala_sales_locked_or_inactive|marketplace_resync_(inactive|archived|linkage_issue)/i;
  await MarketplaceStockPushJobModel.updateMany(
    {
      status: 'failed',
      $or: [{ errorMessages: terminalPattern }, { 'lastSummary.errors': terminalPattern }],
    },
    { $set: { status: 'quarantined' }, $unset: { lockedUntil: '', lockOwner: '' } },
  ).exec();
  const jobs = await MarketplaceStockPushJobModel.find(
    {
      // `failed` is terminal and must wait for an explicit/manual retry. All
      // provider-transient failures are persisted as `pending` above, so
      // including failed here would create a validation/auth retry loop.
      status: 'pending',
      $or: [
        { lockedUntil: { $exists: false } },
        { lockedUntil: null },
        { lockedUntil: { $lte: now } },
      ],
      $and: [
        {
          $or: [
            { nextAttemptAt: { $exists: false } },
            { nextAttemptAt: null },
            { nextAttemptAt: { $lte: now } },
          ],
        },
      ],
    },
    { variantId: 1 },
  )
    .sort({ updatedAt: 1 })
    .limit(Math.max(1, Math.min(500, Math.floor(limit))))
    .lean()
    .exec();

  if (!jobs.length) return { attempted: 0, succeeded: 0, failed: 0, errors: [] };
  const results = await mapConcurrent(jobs, Math.min(PUSH_CONCURRENCY, 4), (job) =>
    processQueuedStockPush(new Types.ObjectId(String(job.variantId))),
  );
  const fulfilled = results
    .filter(
      (result): result is PromiseFulfilledResult<SyncServiceSummary> =>
        result.status === 'fulfilled',
    )
    .map((result) => result.value);
  const rejectedErrors = results
    .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    .map((result) => getSettledError(result.reason));
  const summary = mergeSummaries(fulfilled);
  return {
    ...summary,
    attempted: summary.attempted + rejectedErrors.length,
    failed: summary.failed + rejectedErrors.length,
    errors: Array.from(new Set([...summary.errors, ...rejectedErrors])).slice(0, 8),
  };
}

/**
 * Push price/stock to exactly the marketplace records LINKED to this variant —
 * resolved by variantId OR the site barcode — using each record's OWN vendorId
 * and barcode. A bare site-barcode fan-out (syncServiceStock) misses records
 * linked by variantId whose barcode drifted from the site after a re-import, so
 * their stock never updates. This targets the real linked rows instead.
 */
export async function syncLinkedVariantToServices(
  variantId: unknown,
  siteBarcode: string | undefined,
  payload: { stock?: number; price?: number },
  // Services to skip — e.g. when a price change ORIGINATED on Digikala we push it
  // to the other platforms but not back to Digikala (avoids a redundant API call
  // and any echo).
  options: {
    exclude?: ('dgk' | 'bsl' | 'snp')[];
    force?: boolean;
    allowSnapp?: boolean;
    onTargetCount?: (total: number) => void;
    onTargetUpdate?: (result: MarketplaceResyncTargetResult) => void | Promise<void>;
  } = {},
): Promise<SyncServiceSummary> {
  if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) return disabledPadiraCatalogSyncSummary();

  if (payload.stock !== undefined && !(await canRunMarketplaceInventorySync())) {
    // Price changes remain allowed; this switch pauses quantity sync only.
    if (payload.price === undefined) return { attempted: 0, succeeded: 0, failed: 0, errors: [] };
    return syncLinkedVariantToServices(variantId, siteBarcode, { price: payload.price }, options);
  }
  if (shouldUseStockPushOutbox(variantId, payload, options)) {
    return enqueueAndProcessLinkedVariantStockPush(
      variantId,
      siteBarcode,
      payload.stock ?? 0,
      options.force === true,
      options,
    );
  }
  return pushLinkedVariantToServicesDirect(variantId, siteBarcode, payload, options);
}

export async function pushLinkedVariantToServicesDirect(
  variantId: unknown,
  siteBarcode: string | undefined,
  payload: { stock?: number; price?: number },
  options: {
    exclude?: ('dgk' | 'bsl' | 'snp')[];
    stockIsFinal?: boolean;
    allowSnapp?: boolean;
    onTargetCount?: (total: number) => void;
    onTargetUpdate?: (result: MarketplaceResyncTargetResult) => void | Promise<void>;
  } = {},
): Promise<SyncServiceSummary> {
  if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) return disabledPadiraCatalogSyncSummary();

  if (payload.stock !== undefined && !(await canRunMarketplaceInventorySync())) {
    if (payload.price === undefined) return { attempted: 0, succeeded: 0, failed: 0, errors: [] };
    return pushLinkedVariantToServicesDirect(
      variantId,
      siteBarcode,
      { price: payload.price },
      options,
    );
  }
  // THE single point where an outward-facing stock number is decided. The safety
  // buffer is applied here — once — so every platform and every caller (periodic
  // push, outbox retry, the inline push on checkout) inherits it automatically.
  let stock =
    payload.stock === undefined
      ? undefined
      : options.stockIsFinal
        ? toMarketplaceStockQuantity(payload.stock)
        : applyMarketplaceSafetyBuffer(payload.stock, getMarketplaceStockBuffer());
  let price: number | undefined;
  if (payload.price !== undefined) {
    try {
      price = normalizeMarketplacePriceToman(payload.price);
    } catch (error) {
      logErrorLater({
        category: 'sync',
        source: 'marketplace.price-validation',
        error,
        metadata: { variantId: String(variantId), barcode: siteBarcode, price: payload.price },
      });
      return {
        attempted: 0,
        succeeded: 0,
        failed: 1,
        errors: ['marketplace_invalid_price'],
      };
    }
  }
  if (stock === undefined && price === undefined) {
    return { attempted: 0, succeeded: 0, failed: 0, errors: [] };
  }

  await connectMongoose();

  const exclude = new Set(options.exclude ?? []);
  const trimmedBarcode = siteBarcode?.trim();
  if (stock !== undefined) {
    stock = toMarketplaceStockQuantity(stock);
  }
  if (stock !== undefined) {
    await assertHolooStockLimit(trimmedBarcode, stock);
  }
  const or: Record<string, unknown>[] = [];
  if (variantId) or.push({ variantId });
  if (trimmedBarcode) or.push({ barcode: trimmedBarcode });
  if (!or.length) return { attempted: 0, succeeded: 0, failed: 0, errors: [] };

  const projection = {
    vendorId: 1,
    barcode: 1,
    variantId: 1,
    dgkVariantId: 1,
    sellerReservation: 1,
    digikalaReservation: 1,
    warehouseStock: 1,
    active: 1,
    archived: 1,
    linkageIssue: 1,
  } as const;
  // Read inactive rows so the result can explain why a target is blocked, but
  // never send a stock/price mutation to one. An inactive Digikala listing must
  // go through the explicit activation flow; repeatedly PATCHing seller-stock
  // only creates a provider 400 retry loop.
  const pushFilter = { archived: { $ne: true } };
  // Automatic reconciliation is observe-only. Snapp may be included here only
  // when the caller is an explicit admin action and the site-level kill switch
  // still allows marketplace mutations; a stale worker job must not bypass it.
  const snappAutomaticSyncEnabled =
    isSnappAutomaticSyncEnabled() || (options.allowSnapp === true && isSnappAdminMutationAllowed());
  const [dgk, bsl, snp] = await Promise.all([
    exclude.has('dgk')
      ? []
      : DgkVariantModel.find({ $and: [{ $or: or }, pushFilter] }, projection).lean(),
    exclude.has('bsl')
      ? []
      : BslVariantModel.find({ $and: [{ $or: or }, pushFilter] }, projection).lean(),
    exclude.has('snp') || !snappAutomaticSyncEnabled
      ? []
      : SnapVariantModel.find({ $and: [{ $or: or }, pushFilter] }, projection).lean(),
  ]);

  const dgkResolution = resolveLinkedRows('dgk', dgk, variantId, trimmedBarcode);
  const bslResolution = resolveLinkedRows('bsl', bsl, variantId, trimmedBarcode);
  const snpResolution = resolveLinkedRows('snp', snp, variantId, trimmedBarcode);
  const resolvedDgk = [...(dgkResolution.rows as LinkedDgkRow[])].sort((left, right) =>
    String(left.vendorId).localeCompare(String(right.vendorId)),
  );
  const resolvedBsl = bslResolution.rows;
  const resolvedSnp = snpResolution.rows;
  const channelReservations = getInventoryReservations(
    (await ProductModel.findOne({ 'variants._id': variantId }, { 'variants.$': 1 }).lean())
      ?.variants?.[0]?.inventory,
  );
  const totalDgkReservation = aggregateDigikalaReservationsForStock(resolvedDgk);
  const totalMarketplaceReservation =
    totalDgkReservation +
    normalizeInventoryReservationQuantity(channelReservations.snapp) +
    normalizeInventoryReservationQuantity(channelReservations.basalaam);
  // `stock` is sellable (base minus all reservations). Reconstruct base once
  // before the allocation helpers so reservations are not subtracted twice.
  const totalInventoryReservation = Object.values(channelReservations).reduce(
    (total, value) => total + normalizeInventoryReservationQuantity(value),
    0,
  );
  const marketplaceBaseStock =
    stock === undefined ? undefined : toMarketplaceStockQuantity(stock) + totalInventoryReservation;
  const basalaamMarketplaceStock =
    marketplaceBaseStock === undefined
      ? undefined
      : computeOtherMarketplaceStock(marketplaceBaseStock, totalMarketplaceReservation);
  const snappMarketplaceStock =
    marketplaceBaseStock === undefined
      ? undefined
      : computeOtherMarketplaceStock(marketplaceBaseStock, totalMarketplaceReservation);

  const targetPlan = planMarketplaceResyncTargets({
    variantId,
    expectedStock: stock ?? 0,
    reservationSnapshot: channelReservations,
    rows: [
      ...resolvedDgk.map((row) => ({
        service: 'dgk' as const,
        variantId: row.variantId,
        vendorId: row.vendorId,
        barcode: row.barcode,
        remoteId: row.dgkVariantId,
        active: row.active,
        archived: row.archived,
        linkageIssue: row.linkageIssue,
        reservationSnapshot: channelReservations,
      })),
      ...resolvedBsl.map((row) => ({
        service: 'bsl' as const,
        variantId: row.variantId,
        vendorId: row.vendorId,
        barcode: row.barcode,
        reservationSnapshot: channelReservations,
      })),
      ...resolvedSnp.map((row) => ({
        service: 'snp' as const,
        variantId: row.variantId,
        vendorId: row.vendorId,
        barcode: row.barcode,
        reservationSnapshot: channelReservations,
      })),
    ],
  });
  const targetKey = (service: string, vendorId: unknown, barcode: unknown, remoteId?: unknown) =>
    `${service}:${String(vendorId || '')}:${String(barcode || '').trim()}:${String(remoteId ?? '')}`;
  const allowedTargets = new Set(
    targetPlan.targets.map((target) =>
      targetKey(target.service, target.vendorId, target.barcode, target.remoteId),
    ),
  );

  // Tag each push error with its platform + branch + barcode so a failure reason
  // is self-explanatory (e.g. "باسلام/پادیرا/001-…: توکن باسلام…") instead of an
  // opaque message — this is what surfaces in the inventory-comparison «ناموفق».
  const tag = (svc: string, vendorId: string, bc: string, p: Promise<unknown>) =>
    p.catch((e) => {
      const msg = e instanceof Error ? e.message : String(e);
      const details = marketplaceErrorDetails(e);
      const status = details.status ? ` HTTP ${details.status}` : '';
      throw new Error(`${svc}/${vendorId}/${bc}: [${details.code}${status}] ${msg}`);
    });

  const serviceResults: NonNullable<SyncServiceSummary['serviceResults']> = {};
  const targetResults: MarketplaceResyncTargetResult[] = [];
  // `serviceResults` is part of the response contract. Keep the per-row
  // settlement promises so the summary cannot return before these entries are
  // populated (the old fire-and-forget callback made failed rows look absent).
  const resultSettlements: Promise<void>[] = [];

  const observedStockFromResults = (results: PromiseSettledResult<unknown>[]) => {
    for (const result of results) {
      if (result.status !== 'fulfilled' || !result.value || typeof result.value !== 'object')
        continue;
      const value = result.value as Record<string, unknown>;
      for (const key of ['observedStock']) {
        const numeric = Number(value[key]);
        if (Number.isSafeInteger(numeric) && numeric >= 0) return numeric;
      }
    }
    return undefined;
  };

  const observedPriceFromResults = (results: PromiseSettledResult<unknown>[]) => {
    for (const result of results) {
      if (result.status !== 'fulfilled' || !result.value || typeof result.value !== 'object')
        continue;
      const value = result.value as Record<string, unknown>;
      const numeric = Number(value.observedPrice);
      if (Number.isSafeInteger(numeric) && numeric >= 0) return numeric;
    }
    return undefined;
  };

  // Tag each row's calls AND remember what was sent to it. The record is written
  // once per row after all of its calls settle, so a row that pushes both stock
  // and price keeps both values in one payload instead of overwriting itself.
  const trackRow = (
    service: SyncPayloadService,
    label: string,
    vendorId: string,
    bc: string,
    sent: { stock?: number; price?: number },
    callFactories: (() => Promise<unknown>)[],
  ): Promise<unknown>[] => {
    const targetBase = {
      service: service as 'dgk' | 'bsl' | 'snp',
      vendorId: String(vendorId),
      variantId: String(variantId),
      barcode: bc,
      expectedStock: sent.stock,
      status: 'queued' as const,
      attempts: 0,
    };
    const publish = (result: MarketplaceResyncTargetResult) => {
      targetResults.push(result);
      try {
        const callback = options.onTargetUpdate?.(result);
        if (callback && typeof (callback as Promise<void>).catch === 'function') {
          void (callback as Promise<void>).catch(() => undefined);
        }
      } catch {
        // Progress reporting is observational and must never stop a sync.
      }
    };
    publish(targetBase);
    const callsAfterPending = async () => {
      await recordVariantSyncPendingLater({
        variantId,
        service,
        vendorId,
        barcode: bc,
        stock: sent.stock,
        price: sent.price,
        siteQuantity: stock,
      });
      return runMarketplaceTargetCallsSequentially(
        callFactories.map((factory) => () => tag(label, vendorId, bc, factory())),
      );
    };
    const rowTask = runMarketplaceTarget(service, String(vendorId), callsAfterPending).then(
      async (tagged) => {
        publish({ ...targetBase, status: 'running', attempts: 1 });
        const results = await Promise.allSettled(tagged);
        const failure = results.find((result) => result.status === 'rejected') as
          | PromiseRejectedResult
          | undefined;
        const observedStock = failure ? undefined : observedStockFromResults(results);
        const observedPrice = failure ? undefined : observedPriceFromResults(results);
        const readbackVerified = results.every(
          (result) =>
            result.status === 'fulfilled' && (result.value as any)?.readback?.verified === true,
        );
        const readbackMismatch = results.some(
          (result) =>
            result.status === 'fulfilled' && Boolean((result.value as any)?.readbackMismatch),
        );
        const failureCode = failure ? marketplaceErrorDetails(failure.reason).code : undefined;
        const outcome = resolveStockSyncOutcome({
          failureCode,
          failureMessage: failure
            ? failure.reason instanceof Error
              ? failure.reason.message
              : String(failure.reason)
            : undefined,
          readbackVerified,
          readbackMismatch,
        });
        const operationState: SyncOperationState = outcome.operationState;
        logErrorLater({
          // A fulfilled HTTP call is not success unless read-back is verified.
          // Keep missing/mismatched read-back visible as a real failure.
          level:
            outcome.status === 'failed'
              ? 'error'
              : outcome.status === 'pending'
                ? 'warning'
                : 'info',
          category: 'marketplace',
          source: 'marketplace.response',
          message: marketplaceResponseMessage(failure?.reason, operationState),
          statusCode: marketplaceErrorDetails(failure?.reason).status,
          metadata: {
            variantId: String(variantId),
            service,
            vendorId,
            barcode: bc,
            request: sent,
            response: results.map((result) =>
              result.status === 'fulfilled'
                ? result.value
                : { status: 'rejected', error: getSettledError(result.reason) },
            ),
            observedStock,
            observedPrice,
            operationState,
            errorCode: failureCode,
          },
        });
        recordVariantSyncOutboundLater({
          variantId,
          service,
          vendorId,
          barcode: bc,
          stock: sent.stock,
          price: sent.price,
          observedStock,
          observedPrice,
          siteQuantity: stock,
          status: outcome.status,
          operationState,
          error: outcome.error,
        });
        serviceResults[`${service}:${vendorId}:${bc}`] = {
          status: outcome.status,
          operationState,
          service,
          vendorId: String(vendorId),
          barcode: bc,
          ...(observedStock === undefined ? {} : { observedStock }),
          ...(observedPrice === undefined ? {} : { observedPrice }),
          ...(failure
            ? { error: outcome.error ?? String(failure.reason) }
            : outcome.status === 'pending' ||
                operationState === 'partial' ||
                operationState === 'pending_reconciliation'
              ? { error: 'marketplace_readback_pending' }
              : {}),
        };
        const targetStatus =
          outcome.operationState === 'verified'
            ? 'verified'
            : outcome.status === 'pending' || outcome.operationState === 'pending_reconciliation'
              ? 'pending_reconciliation'
              : outcome.operationState === 'partial'
                ? 'partial'
                : 'failed';
        publish({
          ...targetBase,
          status: targetStatus,
          attempts: 1,
          ...(sent.stock === undefined ? {} : { expectedStock: sent.stock }),
          ...(observedStock === undefined ? {} : { observedStock }),
          ...(outcome.error ? { error: outcome.error } : {}),
        });
        if (failure) {
          const reason =
            failure.reason instanceof Error ? failure.reason : new Error(String(failure.reason));
          if (outcome.status === 'pending') Object.assign(reason, { syncOutcome: 'pending' });
          throw reason;
        }
        if (outcome.status === 'pending') {
          const pending = new Error(outcome.error ?? 'marketplace_readback_pending');
          Object.assign(pending, { syncOutcome: 'pending', retryable: false });
          throw pending;
        }
      },
    );
    resultSettlements.push(
      rowTask.then(
        () => undefined,
        () => undefined,
      ),
    );
    return [rowTask];
  };

  const tasks: Promise<unknown>[] = [];
  let dgkReservationsBeforeRow = 0;
  for (const r of resolvedDgk) {
    const bc = String(r.barcode || '').trim();
    if (!r.vendorId || !bc) continue;
    if (!allowedTargets.has(targetKey('dgk', r.vendorId, bc, r.dgkVariantId))) continue;
    const rowReservation = dgkRowReservation(r);
    const sellerStock =
      stock === undefined
        ? undefined
        : computeDgkSequentialStock(stock, dgkReservationsBeforeRow, rowReservation);
    dgkReservationsBeforeRow += rowReservation;
    const calls: (() => Promise<unknown>)[] = [];
    if (sellerStock !== undefined) {
      const dgkId = Number(r.dgkVariantId);
      const vendorId = String(r.vendorId);
      const stockPush = () => updateDgkVariantStockById(vendorId, dgkId, sellerStock);
      // Digikala accepts seller_stock and activation together on the variant
      // update body; the adapter sends both atomically.
      calls.push(stockPush);
    }
    if (price !== undefined) {
      const vendorId = String(r.vendorId);
      calls.push(() => updateDgkPriceById(vendorId, Number((r as any).dgkVariantId), price));
    }
    tasks.push(
      ...trackRow('dgk', 'دیجی‌کالا', r.vendorId, bc, { stock: sellerStock, price }, calls),
    );
  }
  for (const r of resolvedBsl) {
    const bc = String(r.barcode || '').trim();
    if (!r.vendorId || !bc) continue;
    if (!allowedTargets.has(targetKey('bsl', r.vendorId, bc))) continue;
    const calls: (() => Promise<unknown>)[] = [];
    if (basalaamMarketplaceStock !== undefined)
      calls.push(() => bslVariantUpdate(r.vendorId, bc, basalaamMarketplaceStock));
    if (price !== undefined) calls.push(() => bslVariantPriceUpdate(r.vendorId, bc, price));
    tasks.push(
      ...trackRow(
        'bsl',
        'باسلام',
        r.vendorId,
        bc,
        { stock: basalaamMarketplaceStock, price },
        calls,
      ),
    );
  }
  for (const r of resolvedSnp) {
    const bc = String(r.barcode || '').trim();
    if (!r.vendorId || !bc) continue;
    if (!allowedTargets.has(targetKey('snp', r.vendorId, bc))) continue;
    const calls: (() => Promise<unknown>)[] = [];
    if (snappMarketplaceStock !== undefined)
      calls.push(() => snpSyncStock(r.vendorId, [{ sku: bc, stock: snappMarketplaceStock }]));
    if (price !== undefined) calls.push(() => snpSyncPrice(r.vendorId, [{ sku: bc, price }]));
    tasks.push(
      ...trackRow('snp', 'اسنپ', r.vendorId, bc, { stock: snappMarketplaceStock, price }, calls),
    );
  }

  // An unresolvable mapping is a real problem, not a no-op. Reported as a failed
  // task so the run is not counted as clean: a silently skipped variant let the
  // durable watermark move past a listing that never got its new quantity.
  for (const key of [
    ...dgkResolution.blocked,
    ...bslResolution.blocked,
    ...snpResolution.blocked,
  ]) {
    tasks.push(
      Promise.reject(
        new Error(`${key}: نگاشت مارکت‌پلیس مبهم است؛ ارسال موجودی انجام نشد (بارکد تکراری).`),
      ),
    );
  }
  for (const blocked of targetPlan.blocked) {
    tasks.push(
      Promise.reject(
        new Error(
          `${blocked.service}/${blocked.vendorId || 'unknown'}/${blocked.barcode || 'unknown'}: marketplace_resync_${blocked.reason}`,
        ),
      ),
    );
  }

  // Blocked and ambiguous targets are terminal outcomes too. Include them in
  // the denominator so parent progress cannot report a false 100% or hide
  // rows that were never sent upstream.
  options.onTargetCount?.(tasks.length);

  const summary = await settleSyncTasks(tasks);
  await Promise.all(resultSettlements);
  summary.serviceResults = serviceResults;
  summary.targetResults = targetResults;
  return summary;
}

export async function syncLinkedVariantActivationToServices(
  variantId: unknown,
  siteBarcode: string | undefined,
  active: boolean,
): Promise<SyncServiceSummary> {
  await connectMongoose();
  const trimmedBarcode = siteBarcode?.trim();
  const or: Record<string, unknown>[] = [];
  if (variantId) or.push({ variantId });
  if (trimmedBarcode) or.push({ barcode: trimmedBarcode });
  if (!or.length) return { attempted: 0, succeeded: 0, failed: 0, errors: [] };

  const dgk = await DgkVariantModel.find(
    { $or: or },
    { vendorId: 1, barcode: 1, variantId: 1, dgkVariantId: 1 },
  ).lean();
  const resolvedDgk = resolveLinkedRows('dgk', dgk, variantId, trimmedBarcode);
  const tasks: Promise<unknown>[] = resolvedDgk.rows
    .filter((row) => row.vendorId && Number.isFinite(Number((row as any).dgkVariantId)))
    .map((row) => {
      const vendorId = String(row.vendorId);
      const barcode = String(row.barcode || trimmedBarcode || '').trim();
      const operation =
        // Activation and stock travel together: the site's active flag is the
        // source of truth, so push the safe stock before activating (Digikala
        // rejects activating an empty listing) and zero it when switching off.
        // The site flag governs this flow, hence enforcePolicy: false.
        applyDgkActivation({
          vendorId,
          dgkVariantId: Number((row as any).dgkVariantId),
          active,
          enforcePolicy: false,
        });
      return operation.then(
        (result) => {
          recordVariantSyncOutboundLater({
            variantId,
            service: 'dgk',
            vendorId,
            barcode,
            operationState: 'verified',
            status: 'succeeded',
          });
          return result;
        },
        (error) => {
          const code = marketplaceErrorDetails(error).code;
          const pendingConfirmation =
            code === 'timeout' ||
            code === 'rate_limited' ||
            code === 'network' ||
            code === 'upstream' ||
            code === 'readback_mismatch';
          recordVariantSyncOutboundLater({
            variantId,
            service: 'dgk',
            vendorId,
            barcode,
            operationState: pendingConfirmation ? 'pending_confirmation' : 'failed',
            status: 'failed',
            error: error instanceof Error ? error.message : String(error),
          });
          throw error;
        },
      );
    });
  for (const key of resolvedDgk.blocked) {
    tasks.push(
      Promise.reject(new Error(`${key}: نگاشت دیجی‌کالا مبهم است؛ تغییر وضعیت انجام نشد.`)),
    );
  }
  return settleSyncTasks(tasks);
}

export async function syncVariantStockById(
  variantId: unknown,
  options: {
    force?: boolean;
    allowSnapp?: boolean;
    onTargetCount?: (total: number) => void;
    onTargetUpdate?: (result: MarketplaceResyncTargetResult) => void | Promise<void>;
  } = {},
): Promise<SyncServiceSummary | undefined> {
  if (!variantId) return;

  const product = await ProductModel.findOne({ 'variants._id': variantId }, { variants: 1 }).lean();
  const variant = product?.variants?.find((item) => `${item._id}` === `${variantId}`);
  if (!variant) return;

  const stock = computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(variant.inventory),
    reservations: getInventoryReservations(variant.inventory),
  });
  if (!inventoryQuantitiesEqual(variant.inventory?.quantity, stock)) {
    await ProductModel.updateOne(
      { 'variants._id': variantId },
      { $set: { 'variants.$.inventory.quantity': stock } },
    ).exec();
  }
  const summary = await syncLinkedVariantToServices(
    variantId,
    variant.barcode,
    { stock },
    { force: options.force === true, allowSnapp: options.allowSnapp === true, ...options },
  );
  if (options.force === true && summary.attempted === 0) {
    const error = new Error('marketplace_stock_push_no_target_attempted');
    Object.assign(error, { summary, variantId: String(variantId) });
    throw error;
  }
  if (summary.failed > 0) {
    const error = new Error(
      `marketplace_stock_push_failed:${summary.failed}/${summary.attempted}:${summary.errors.join(' | ')}`,
    );
    Object.assign(error, { summary, variantId: String(variantId) });
    throw error;
  }
  return summary;
}

export function computeReservationAdjustedStock(currentStock: unknown, reservationDelta: number) {
  const current = normalizeInventoryQuantity(currentStock);
  const delta = roundInventoryQuantity(reservationDelta);
  return normalizeInventoryQuantity(current - delta);
}

function normalizeVariantObjectId(variantId: unknown) {
  if (variantId instanceof Types.ObjectId) return variantId;
  const text = String(variantId || '');
  return Types.ObjectId.isValid(text) ? new Types.ObjectId(text) : undefined;
}

/**
 * Reservation-as-sold: when a marketplace reservation appears/clears for a
 * linked variant, hold/release that many units from the SITE stock so the same
 * unit can't be oversold elsewhere (owner decision). `delta` is the change in
 * reserved count (>0 newly reserved → decrement available; <0 released →
 * restore). After adjusting the site quantity we re-sync it to every platform.
 *
 * Safe failure mode: site quantity is clamped at 0, so if a reservation is NOT
 * released as expected the worst case is showing 0 (under-sell), never negative
 * or oversell. Every adjustment is logged for monitoring.
 */
export async function applyReservationDeltaToSite(
  variantId: unknown,
  barcode: string | undefined,
  delta: number,
): Promise<void> {
  if (!variantId || !delta) return;
  await connectMongoose();
  const variantObjectId = normalizeVariantObjectId(variantId);
  if (!variantObjectId) return;

  const normalizedDelta = roundInventoryQuantity(delta);
  if (!normalizedDelta) return;

  const now = new Date();
  await ProductModel.updateOne(
    { 'variants._id': variantObjectId },
    [
      {
        $set: {
          variants: {
            $map: {
              input: '$variants',
              as: 'variant',
              in: {
                $cond: {
                  if: { $eq: ['$$variant._id', variantObjectId] },
                  then: {
                    $mergeObjects: [
                      '$$variant',
                      {
                        inventory: {
                          $mergeObjects: [
                            '$$variant.inventory',
                            {
                              baseQuantity: {
                                $ifNull: [
                                  '$$variant.inventory.baseQuantity',
                                  '$$variant.inventory.quantity',
                                ],
                              },
                              reservations: {
                                $mergeObjects: [
                                  {
                                    site: 0,
                                    digikala: 0,
                                    snapp: 0,
                                    basalaam: 0,
                                  },
                                  '$$variant.inventory.reservations',
                                  {
                                    digikala: {
                                      $max: [
                                        {
                                          $round: [
                                            {
                                              $add: [
                                                {
                                                  $ifNull: [
                                                    '$$variant.inventory.reservations.digikala',
                                                    0,
                                                  ],
                                                },
                                                normalizedDelta,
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
                              quantity: {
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
                                        {
                                          $ifNull: ['$$variant.inventory.reservations.basalaam', 0],
                                        },
                                        0,
                                      ],
                                    },
                                    digikalaReservedNext: {
                                      $max: [
                                        {
                                          $round: [
                                            {
                                              $add: [
                                                {
                                                  $ifNull: [
                                                    '$$variant.inventory.reservations.digikala',
                                                    0,
                                                  ],
                                                },
                                                normalizedDelta,
                                              ],
                                            },
                                            INVENTORY_DECIMAL_PLACES,
                                          ],
                                        },
                                        0,
                                      ],
                                    },
                                  },
                                  in: {
                                    $max: [
                                      {
                                        $round: [
                                          {
                                            $subtract: [
                                              '$$baseQuantity',
                                              {
                                                $add: [
                                                  '$$siteReserved',
                                                  '$$digikalaReservedNext',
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
                              },
                            },
                          ],
                        },
                        updatedAt: now,
                      },
                    ],
                  },
                  else: '$$variant',
                },
              },
            },
          },
          updatedAt: now,
        },
      },
    ],
    { runValidators: true },
  );
  const product = await ProductModel.findOne(
    { 'variants._id': variantObjectId },
    { 'variants.$': 1 },
  ).lean();
  const sv = product?.variants?.[0];
  if (!sv) return;
  const next = computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(sv.inventory),
    reservations: getInventoryReservations(sv.inventory),
  });
  const digikalaReserved = normalizeInventoryReservationQuantity(
    sv.inventory?.reservations?.digikala,
  );
  console.log(
    `[reservation-hold] variant=${String(variantId)} barcode=${barcode ?? '-'} delta=${normalizedDelta} dgk_reserved=${digikalaReserved} stock=${next}`,
  );
  await syncLinkedVariantToServices(variantId, barcode, { stock: next });
}

export async function applyDigikalaReservationToSite(
  variantId: unknown,
  barcode: string | undefined,
  reservation: number,
): Promise<void> {
  if (!variantId) return;
  await connectMongoose();
  const normalizedReservation = normalizeInventoryReservationQuantity(reservation);
  const next = await setVariantDigikalaReservation(variantId, normalizedReservation);
  if (next === undefined) return;
  console.log(
    `[reservation-set] variant=${String(variantId)} barcode=${barcode ?? '-'} dgk_reserved=${normalizedReservation} stock=${next}`,
  );
  await syncLinkedVariantToServices(variantId, barcode, { stock: next });
}
