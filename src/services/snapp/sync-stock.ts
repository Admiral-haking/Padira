import ProductModel from '@/models/catalog/Product';
import { snpGetProductDetails, snpGetVendors, snpUpdateProducts } from '@/snapp/api';
import SnapVariantModel from '@/models/snapp/variants';
import DgkVariantModel from '@/models/digikala/variants';
import { logErrorLater } from '@/observability/error-log';
import { applyMarketplaceSafetyBuffer } from '@/lib/marketplace-stock';
import { getMarketplaceStockBuffer } from '@/services/settings/settingsService';
import {
  normalizeMarketplaceDiscountToman,
  normalizeMarketplacePriceToman,
  normalizeMarketplaceStock,
} from '@/services/marketplace/validation';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';
import {
  executeMarketplaceMutation,
  marketplaceErrorDetails,
  pollMarketplaceReadback,
} from '@/services/marketplace/adapter-contract';

/**
 * Snapp's product PATCH validates `stock` and `price` together and rejects a
 * partial update, so every push must carry BOTH fields. Sending the *cached*
 * counterpart (SnapVariantModel) re-pushes a stale value whenever the cache has
 * drifted (an order, an earlier failed push, a site-side edit) — which is how a
 * price update silently clobbered Snapp's stock, and vice-versa. The site
 * Product is the source of truth, so resolve the co-field from it (by barcode),
 * falling back to the cache only when the variant isn't found.
 */
type SiteTruth = { price?: number; stock?: number };

/**
 * Snapp requires a price alongside a stock PATCH. A stock-only operation must
 * preserve the price already stored by Snapp; it is not a price synchronization
 * command. Explicit price updates use the requested price instead.
 */
export function resolveSnappStockCompanionPrice(input: {
  action: 'stock update' | 'price update' | 'special-price update';
  livePrice?: unknown;
  requestedPrice?: unknown;
  fallbackPrice?: unknown;
}): number | undefined {
  const candidates =
    input.action === 'stock update'
      ? [input.livePrice, input.fallbackPrice, input.requestedPrice]
      : [input.requestedPrice, input.fallbackPrice, input.livePrice];
  for (const candidate of candidates) {
    const numeric = Number(candidate);
    if (Number.isFinite(numeric) && numeric > 0) return normalizeMarketplacePriceToman(numeric);
  }
  return undefined;
}

/**
 * A Digikala reservation can be mirrored on several seller rows. The shared
 * reservation is one hold and must be counted once; seller-specific holds are
 * independent and remain additive.
 */
export function aggregateDigikalaReservations(
  rows: Array<{ digikalaReservation?: unknown; sellerReservation?: unknown }>,
) {
  const shared = rows.reduce(
    (max, row) => Math.max(max, Math.max(0, Number(row.digikalaReservation) || 0)),
    0,
  );
  const independent = rows.reduce(
    (sum, row) => sum + Math.max(0, Number(row.sellerReservation) || 0),
    0,
  );
  return shared + independent;
}

/**
 * Resolve site price/stock for MANY barcodes in a single query (keyed by both
 * barcode and sku), instead of one findOne per item — the per-item lookup made a
 * bulk push do hundreds of round-trips.
 *
 * `stock` is the OUTBOUND figure, not the raw ledger number. Snapp requires
 * `stock` on every product entry — even for a price-only or discount-only PATCH
 * — so this map decides what a price push tells Snapp we hold. The old local
 * freeze flag is intentionally ignored; risk analysis is warning-only and a
 * stale flag must not silently turn a real quantity into zero.
 */
async function getSiteTruthMap(barcodes: string[]): Promise<Map<string, SiteTruth>> {
  const map = new Map<string, SiteTruth>();
  const list = Array.from(new Set(barcodes.map((b) => String(b || '').trim()).filter(Boolean)));
  if (!list.length) return map;
  const buffer = getMarketplaceStockBuffer();
  const products = await ProductModel.find(
    { $or: [{ 'variants.barcode': { $in: list } }, { 'variants.sku': { $in: list } }] },
    {
      'variants.barcode': 1,
      'variants.sku': 1,
      'variants.price.amount': 1,
      'variants.inventory.quantity': 1,
      'variants.inventory.baseQuantity': 1,
      'variants.inventory.reservations': 1,
    },
  ).lean();
  const dgkRows = await DgkVariantModel.find(
    { barcode: { $in: list } },
    { barcode: 1, digikalaReservation: 1, sellerReservation: 1 },
  ).lean();
  const dgkRowsByBarcode = new Map<
    string,
    Array<{ digikalaReservation?: unknown; sellerReservation?: unknown }>
  >();
  for (const row of dgkRows) {
    const barcode = String(row.barcode || '').trim();
    if (!barcode) continue;
    const rows = dgkRowsByBarcode.get(barcode) ?? [];
    rows.push(row);
    dgkRowsByBarcode.set(barcode, rows);
  }
  const dgkReservations = new Map(
    Array.from(dgkRowsByBarcode, ([barcode, rows]) => [
      barcode,
      aggregateDigikalaReservations(rows),
    ]),
  );
  for (const p of products) {
    for (const sv of p.variants ?? []) {
      const reservations = getInventoryReservations(sv.inventory);
      const marketplaceDigikalaReservation = Math.max(
        reservations.digikala,
        dgkReservations.get(String(sv.barcode || '').trim()) ?? 0,
      );
      const truth: SiteTruth = {
        price: Math.floor(Number(sv.price?.amount ?? 0)) || undefined,
        stock: applyMarketplaceSafetyBuffer(
          computeSellableQuantity({
            baseQuantity: getInventoryBaseQuantity(sv.inventory),
            reservations: { ...reservations, digikala: marketplaceDigikalaReservation },
          }),
          buffer,
        ),
      };
      if (sv.barcode && list.includes(sv.barcode) && !map.has(sv.barcode))
        map.set(sv.barcode, truth);
      if (sv.sku && list.includes(sv.sku) && !map.has(sv.sku)) map.set(sv.sku, truth);
    }
  }
  return map;
}

type SnappSyncProduct = {
  sku: string;
  stock?: number;
  special_price_stock?: number;
  price?: number;
  special_price?: number;
  special_price_start_at?: string;
  special_price_end_at?: string;
};

type SnappLiveProduct = {
  price?: unknown;
  discount?: {
    special_price?: unknown;
    stock?: unknown;
    start_at?: string;
    end_at?: string;
  } | null;
};

/**
 * Build a stock-only payload using the provider's live price as the required
 * companion field. A stock sync must never turn the site's or cache's price
 * into an accidental price mutation.
 */
export function buildSnappStockMutationProduct(
  product: SnappSyncProduct,
  live: SnappLiveProduct,
): SnappSyncProduct {
  const livePrice = resolveSnappStockCompanionPrice({
    action: 'stock update',
    livePrice: live.price,
  });
  if (livePrice === undefined) throw new Error('snapp_stock_update_live_price_missing');

  const stockSafeProduct = { ...product, price: livePrice };
  const discount = live.discount;
  if (!discount) {
    const {
      special_price: _specialPrice,
      special_price_stock: _specialPriceStock,
      special_price_start_at: _specialPriceStartAt,
      special_price_end_at: _specialPriceEndAt,
      ...withoutCampaignFields
    } = stockSafeProduct;
    return withoutCampaignFields;
  }

  return {
    ...stockSafeProduct,
    special_price: normalizeMarketplacePriceToman(discount.special_price),
    ...(product.special_price_stock === undefined
      ? {}
      : { special_price_stock: normalizeMarketplaceStock(product.special_price_stock) }),
    ...(toSnappDate(discount.start_at)
      ? { special_price_start_at: toSnappDate(discount.start_at) }
      : {}),
    ...(toSnappDate(discount.end_at) ? { special_price_end_at: toSnappDate(discount.end_at) } : {}),
  };
}

/**
 * A delayed read-back retry must use the same provider-live companion price as
 * the first stock mutation. Re-sending the original stock-only object would
 * let an internal/stale price overwrite the listing on the retry path.
 */
export function buildSnappStockRetryPayload(
  product: SnappSyncProduct,
  live: SnappLiveProduct,
): SnappSyncProduct {
  return buildSnappStockMutationProduct(product, live);
}

const SNAPP_PRODUCTS_BATCH_SIZE = 50;
const SNAPP_READBACK_ATTEMPTS = 8;
const SNAPP_READBACK_DELAY_MS = 1000;

function chunkProducts<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

async function readSnappProductWithRetry(
  vendorId: string,
  branchId: string,
  productId: string,
  isReady: (detail: Awaited<ReturnType<typeof snpGetProductDetails>>) => boolean,
) {
  let last: Awaited<ReturnType<typeof snpGetProductDetails>> | undefined;
  for (let attempt = 1; attempt <= SNAPP_READBACK_ATTEMPTS; attempt += 1) {
    last = await snpGetProductDetails(vendorId, branchId, productId);
    if (isReady(last) || attempt === SNAPP_READBACK_ATTEMPTS) return last;
    await new Promise((resolve) => setTimeout(resolve, SNAPP_READBACK_DELAY_MS));
  }
  throw new Error(`snapp ${productId} read-back failed`);
}

function formatSnappError(error: any, action: string) {
  const status = error?.status ? ` ${error.status}` : '';
  const data = error?.data;

  // Laravel-style 422 bodies carry the useful per-field reasons in `errors`
  // (e.g. { "products.0.price": ["..."] }); the top-level `message` is just the
  // generic "خطا در اعتبارسنجی فرم های ورودی". Flatten `errors` so we can see why.
  const stringify = (value: unknown): string =>
    typeof value === 'string'
      ? value
      : (() => {
          try {
            return JSON.stringify(value);
          } catch {
            return String(value);
          }
        })();

  let details: string | undefined;
  if (typeof data === 'string') {
    details = data;
  } else if (data && typeof data === 'object') {
    const parts: string[] = [];
    if (data.message) parts.push(stringify(data.message));
    if (data.code) parts.push(`code=${data.code}`);
    if (data.trackId) parts.push(`trackId=${data.trackId}`);
    // `errors` can be an array or an object keyed by index; values may themselves
    // be objects, so stringify them rather than relying on String() (which yields
    // the useless "[object Object]").
    if (data.errors && typeof data.errors === 'object' && Object.keys(data.errors).length) {
      const errs = Object.entries(data.errors)
        .map(
          ([field, msgs]) =>
            `${field}: ${Array.isArray(msgs) ? msgs.map(stringify).join(', ') : stringify(msgs)}`,
        )
        .join(' | ');
      parts.push(errs);
    }
    details = parts.join(' ') || data?.error || error?.message;
  } else {
    details = error?.message;
  }

  return `snapp ${action} failed${status}${details ? `: ${details}` : ''}`;
}

async function updateSnappBranches(
  vendorId: string,
  products: SnappSyncProduct[],
  action: string,
  onSuccess?: () => Promise<unknown>,
): Promise<{
  observedStock?: number;
  observedPrice?: number;
  readback: { verified: boolean };
}> {
  if (!products.length) {
    // Silent no-op was hiding why Snapp "does nothing": the barcode had no Snapp
    // record (or a non-positive price), so nothing was built to push.
    throw new Error(`snapp ${action} failed: no matching Snapp record for ${vendorId}`);
  }

  const { data } = await snpGetVendors(vendorId);
  // Push to EVERY branch the vendor has — NOT only status === 'ACTIVE'. The live
  // vendor's branch was `CLOSE`, so the strict filter silently dropped all
  // updates. Snapp still accepts product updates for non-active branches; any
  // branch that genuinely can't be updated is reported per-branch below.
  const branches = data;
  if (!branches.length) {
    throw new Error(`snapp ${action} failed: vendor ${vendorId} has no branches`);
  }
  const failures: string[] = [];
  const observedStocks = new Set<number>();
  const observedPrices = new Set<number>();
  const rows = await SnapVariantModel.find(
    {
      vendorId,
      barcode: { $in: products.map((product) => product.sku) },
      mappingStatus: { $nin: ['invalid_barcode', 'ambiguous_barcode'] },
    },
    { barcode: 1, snpProductId: 1, storeId: 1, variantId: 1 },
  ).lean();
  const rowsByBranchBarcode = new Map<string, typeof rows>();
  for (const row of rows) {
    const barcode = String(row.barcode || '').trim();
    const key = `${String((row as any).storeId || '').trim()}:${barcode}`;
    const group = rowsByBranchBarcode.get(key);
    if (group) group.push(row);
    else rowsByBranchBarcode.set(key, [row]);
  }
  const ambiguousBranchBarcodes = new Set<string>();
  for (const [branchBarcode, candidates] of rowsByBranchBarcode) {
    if (candidates.length > 1) {
      ambiguousBranchBarcodes.add(branchBarcode);
      const [, barcode] = branchBarcode.split(':');
      const error = new Error(
        `snapp_duplicate_sku_mapping:${vendorId}:${branchBarcode}:targets=${candidates.map((candidate) => String(candidate.snpProductId)).join(',')}`,
      ) as Error & { status?: number; upstreamCode?: string };
      error.status = 409;
      error.upstreamCode = 'snapp_duplicate_sku_mapping';
      failures.push(formatSnappError(error, action));
      logErrorLater({
        category: 'sync',
        source: `snapp.${action}`,
        error,
        statusCode: 409,
        metadata: {
          platform: 'snapp',
          operation: action,
          vendorId,
          barcode,
          storeId: branchBarcode.split(':')[0],
          targets: candidates.map((candidate) => String(candidate.snpProductId)),
        },
      });
    }
  }
  const rowByBranchBarcode = new Map(
    Array.from(rowsByBranchBarcode.entries())
      .filter(([branchBarcode]) => !ambiguousBranchBarcodes.has(branchBarcode))
      .map(([branchBarcode, candidates]) => [branchBarcode, candidates[0]]),
  );

  await Promise.all(
    branches.map(async ({ id }) => {
      const branchKey = (sku: string) => `${String(id)}:${String(sku).trim()}`;
      const legacyKey = (sku: string) => `:${String(sku).trim()}`;
      const mappingForBranch = (sku: string) =>
        rowByBranchBarcode.get(branchKey(sku)) ?? rowByBranchBarcode.get(legacyKey(sku));
      const isAmbiguousForBranch = (sku: string) =>
        ambiguousBranchBarcodes.has(branchKey(sku)) || ambiguousBranchBarcodes.has(legacyKey(sku));
      const branchProducts = products.filter(
        (product) => !isAmbiguousForBranch(product.sku) && Boolean(mappingForBranch(product.sku)),
      );
      const safeBatches = chunkProducts(branchProducts, SNAPP_PRODUCTS_BATCH_SIZE);
      for (let index = 0; index < safeBatches.length; index++) {
        const originalBatch = safeBatches[index];
        try {
          // Snapp ignores `special_price_stock` when it is sent without the
          // active campaign fields. Read the branch's live campaign and resend
          // its price/window together with the new quantity. For a product
          // without a campaign, omit the campaign-only stock field entirely.
          const batch = await Promise.all(
            originalBatch.map(async (product) => {
              if (product.special_price_stock === undefined || product.special_price !== undefined)
                return product;
              const mapping = mappingForBranch(product.sku);
              if (!mapping) return product;
              const current = await snpGetProductDetails(
                vendorId,
                String(id),
                mapping.snpProductId,
              );
              if (action === 'stock update') {
                return buildSnappStockMutationProduct(product, current.data);
              }
              const discount = current.data?.discount;
              // Snapp validates stock and price in one PATCH, but a stock-only
              // operation must not turn the site's price into an overwrite
              // command. Preserve the live Snapp price as the required
              // companion field; price changes go through snpSyncPrice.
              const companionPrice = resolveSnappStockCompanionPrice({
                action: action as 'stock update' | 'price update' | 'special-price update',
                livePrice: current.data?.price,
                requestedPrice: product.price,
              });
              const stockSafeProduct =
                action === 'stock update' && companionPrice !== undefined
                  ? { ...product, price: companionPrice }
                  : product;
              if (!discount) {
                const { special_price_stock: _unused, ...withoutCampaignStock } = stockSafeProduct;
                return withoutCampaignStock;
              }
              return {
                ...stockSafeProduct,
                special_price: normalizeMarketplacePriceToman(discount.special_price),
                special_price_stock: normalizeMarketplaceStock(product.special_price_stock),
                special_price_start_at: toSnappDate(discount.start_at),
                special_price_end_at: toSnappDate(discount.end_at),
              };
            }),
          );
          console.log(`snapp ${action} -> branch ${id}`, {
            vendorId,
            batch: index + 1,
            batches: safeBatches.length,
            products: batch.length,
          });
          const mutationResponse = await executeMarketplaceMutation({
            execute: () => snpUpdateProducts(vendorId, id, { products: batch }),
            attempts: 3,
            baseDelayMs: 700,
          });
          const responseRows = Array.isArray((mutationResponse as any)?.response?.data)
            ? (mutationResponse as any).response.data
            : [];
          for (const product of batch) {
            const expectedMapping = mappingForBranch(product.sku);
            const responseRow = responseRows.find(
              (item: any) => String(item?.sku || '') === product.sku,
            );
            const actualProductId = String(
              responseRow?.inventory_product_id || responseRow?.id || responseRow?.d || '',
            );
            if (
              expectedMapping?.snpProductId &&
              actualProductId &&
              actualProductId !== String(expectedMapping.snpProductId)
            ) {
              const error = new Error(
                `snapp_duplicate_sku_target_mismatch:${vendorId}:${id}:${product.sku}:expected=${expectedMapping.snpProductId}:updated=${actualProductId}`,
              ) as Error & { status?: number; data?: unknown; upstreamCode?: string };
              error.status = 409;
              error.data = mutationResponse.response;
              error.upstreamCode = 'snapp_duplicate_sku_target_mismatch';
              throw error;
            }
          }
        } catch (err: any) {
          const message = formatSnappError(err, action);
          failures.push(message);
          console.error(message, {
            platform: 'snapp',
            operation: action,
            vendorId,
            branchId: String(id),
            request: originalBatch,
            response: err?.data,
            ...marketplaceErrorDetails(err),
          });
          logErrorLater({
            category: 'sync',
            source: `snapp.${action}`,
            error: err,
            statusCode: marketplaceErrorDetails(err).status,
            metadata: {
              platform: 'snapp',
              operation: action,
              vendorId,
              branchId: String(id),
              request: originalBatch,
              response: err?.data,
              ...marketplaceErrorDetails(err),
            },
          });
        }
      }
    }),
  );

  // PATCH acknowledgement is not proof that Snapp stored the quantity. Read
  // each mapped product back from the same branch before marking the local row
  // successful; this prevents a green sync when a branch silently normalizes
  // or rejects a value after accepting the batch request.
  if (!failures.length) {
    await Promise.all(
      branches.flatMap((branch) =>
        rows.map(async (row) => {
          if (
            String((row as any).storeId || '') &&
            String((row as any).storeId) !== String(branch.id)
          )
            return;
          const expected = products.find((product) => product.sku === row.barcode);
          if (
            ambiguousBranchBarcodes.has(`${String(branch.id)}:${String(row.barcode)}`) ||
            ambiguousBranchBarcodes.has(`:${String(row.barcode)}`)
          )
            return;
          if (!expected) return;
          const expectedStock = normalizeMarketplaceStock(expected.stock);
          const expectedSpecialPriceStock =
            expected.special_price_stock === undefined
              ? undefined
              : normalizeMarketplaceStock(expected.special_price_stock);
          const stockMatches = (candidate: Awaited<ReturnType<typeof snpGetProductDetails>>) => {
            const baseMatches = Math.floor(Number(candidate.data?.stock)) === expectedStock;
            if (expectedSpecialPriceStock === undefined || !candidate.data?.discount)
              return baseMatches;
            return (
              baseMatches &&
              Math.floor(Number(candidate.data.discount.stock)) === expectedSpecialPriceStock
            );
          };
          let detail = await readSnappProductWithRetry(
            vendorId,
            String(branch.id),
            row.snpProductId,
            stockMatches,
          );
          let actual = Math.max(0, Math.floor(Number(detail.data?.stock)));
          if (!Number.isFinite(actual) || actual !== expectedStock) {
            // A successful batch PATCH can be acknowledged before the branch
            // worker applies the row, and in some cases the batch silently
            // leaves one row unchanged. Retry that row alone once before
            // reporting a false success to the admin.
            const retryProduct =
              action === 'stock update'
                ? buildSnappStockRetryPayload(expected, detail.data)
                : expected;
            await executeMarketplaceMutation({
              execute: () =>
                snpUpdateProducts(vendorId, String(branch.id), { products: [retryProduct] }),
              attempts: 3,
              baseDelayMs: 700,
            });
            detail = await readSnappProductWithRetry(
              vendorId,
              String(branch.id),
              row.snpProductId,
              stockMatches,
            );
            actual = Math.max(0, Math.floor(Number(detail.data?.stock)));
          }
          const actualDiscountStock = detail.data?.discount
            ? Math.max(0, Math.floor(Number(detail.data.discount.stock)))
            : undefined;
          if (
            !Number.isFinite(actual) ||
            actual !== expectedStock ||
            (expectedSpecialPriceStock !== undefined &&
              actualDiscountStock !== undefined &&
              actualDiscountStock !== expectedSpecialPriceStock)
          ) {
            const readback = detail.data as any;
            const warehouseStock = Number(readback?.warehouse_stock);
            const capacity = Number(readback?.capacity);
            const active = readback?.active;
            console.error('snapp stock read-back mismatch', {
              vendorId,
              branchId: String(branch.id),
              productId: row.snpProductId,
              barcode: row.barcode,
              expectedStock,
              actualStock: actual,
              expectedSpecialPriceStock,
              actualDiscountStock,
              warehouseStock: Number.isFinite(warehouseStock) ? warehouseStock : null,
              capacity: Number.isFinite(capacity) ? capacity : (readback?.capacity ?? null),
              active: typeof active === 'boolean' ? active : null,
              response: detail.data,
            });
            throw new Error(
              `snapp_stock_readback_mismatch:${vendorId}:${branch.id}:${row.barcode}:${expectedStock}:${actual}:discount=${expectedSpecialPriceStock ?? 'unchanged'}/${actualDiscountStock ?? 'none'}:warehouse=${Number.isFinite(warehouseStock) ? warehouseStock : 'unknown'}:capacity=${Number.isFinite(capacity) ? capacity : 'unknown'}:active=${typeof active === 'boolean' ? active : 'unknown'}`,
            );
          }
          observedStocks.add(actual);
          if (action === 'price update' && expected.price !== undefined) {
            const actualPrice = Math.floor(Number(detail.data?.price));
            if (!Number.isFinite(actualPrice) || actualPrice !== expected.price) {
              throw new Error(
                `snapp_price_readback_mismatch:${vendorId}:${branch.id}:${row.barcode}:${expected.price}:${actualPrice}`,
              );
            }
            observedPrices.add(actualPrice);
          }
          if (action === 'special-price update' && expected.special_price !== undefined) {
            const actualSpecialPrice = Math.max(
              0,
              Math.floor(Number(detail.data?.discount?.special_price ?? 0)),
            );
            if (actualSpecialPrice !== expected.special_price) {
              throw new Error(
                `snapp_special_price_readback_mismatch:${vendorId}:${branch.id}:${row.barcode}:${expected.special_price}:${actualSpecialPrice}`,
              );
            }
          }
        }),
      ),
    );
  }

  if (failures.length) {
    throw new Error(Array.from(new Set(failures)).join(' | '));
  }

  await onSuccess?.();
  return {
    observedStock: observedStocks.size === 1 ? [...observedStocks][0] : undefined,
    observedPrice: observedPrices.size === 1 ? [...observedPrices][0] : undefined,
    readback: { verified: true },
  };
}

function toSnappDate(value?: string) {
  if (!value) return undefined;
  // Snapp returns local calendar timestamps as `YYYY-MM-DD HH:mm:ss` without a
  // timezone. Parsing that through Date and converting to UTC can move Tehran's
  // early-morning timestamps to the previous day. The API only wants the date,
  // so preserve its explicit calendar component exactly.
  const calendarDate = value.match(/^(\d{4}-\d{2}-\d{2})(?:[ T]|$)/)?.[1];
  if (calendarDate) return calendarDate;
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return undefined;
  return date.toISOString().slice(0, 10);
}

export async function snpSyncStock(
  vendorId: string,
  products: { sku: string; stock: number; price?: number }[],
) {
  const syncedProducts: SnappSyncProduct[] = [];
  const skippedBarcodes: string[] = [];
  const skippedReasons: string[] = [];
  const requestedBarcodes = Array.from(
    new Set(products.map((product) => String(product.sku || '').trim()).filter(Boolean)),
  );
  const mappings = await SnapVariantModel.find(
    { vendorId, barcode: { $in: requestedBarcodes } },
    { barcode: 1, variantId: 1, snpProductId: 1, price: 1 },
  ).lean();
  const mappingsByBarcode = new Map<string, typeof mappings>();
  for (const mapping of mappings) {
    const barcode = String(mapping.barcode || '').trim();
    const group = mappingsByBarcode.get(barcode);
    if (group) group.push(mapping);
    else mappingsByBarcode.set(barcode, [mapping]);
  }

  for (let index = 0; index < products.length; index++) {
    const barcode = String(products[index].sku || '').trim();
    const candidates = mappingsByBarcode.get(barcode) ?? [];
    const linkedVariantIds = new Set(
      candidates.map((item) => String(item.variantId || '')).filter(Boolean),
    );
    // The same site variant may legitimately have one listing per Snapp branch.
    // Only different site variants sharing a barcode are ambiguous.
    if (linkedVariantIds.size > 1 || (linkedVariantIds.size === 0 && candidates.length > 1)) {
      skippedBarcodes.push(barcode);
      skippedReasons.push(
        `${barcode}:mapping_ambiguous:${candidates.map((item) => String(item.snpProductId)).join(',')}`,
      );
      logErrorLater({
        category: 'sync',
        source: 'snapp.sync-stock',
        message: 'snapp_duplicate_sku_mapping_blocked',
        metadata: {
          vendorId,
          barcode,
          targets: candidates.map((item) => String(item.snpProductId)),
          variantIds: Array.from(linkedVariantIds),
        },
      });
      continue;
    }
    const s = candidates[0];
    if (!s) {
      skippedBarcodes.push(barcode);
      skippedReasons.push(`${barcode}:mapping_missing`);
      continue;
    }
    try {
      syncedProducts.push({
        sku: barcode,
        stock: normalizeMarketplaceStock(products[index].stock),
        // During an active campaign Snapp serves `discount.stock`, which is
        // independent from the base `stock`. Updating only the base quantity
        // leaves the storefront on the old number and produces a permanent
        // read-back mismatch. Keep both stock buckets on the site truth.
        special_price_stock: normalizeMarketplaceStock(products[index].stock),
      });
    } catch {
      skippedBarcodes.push(barcode);
      skippedReasons.push(`${barcode}:invalid_stock`);
    }
  }

  if (skippedBarcodes.length) {
    logErrorLater({
      category: 'sync',
      source: 'snapp.sync-stock',
      message: 'snapp_stock_update_items_skipped',
      metadata: {
        vendorId,
        barcodes: skippedBarcodes.slice(0, 20),
        reasons: skippedReasons.slice(0, 20),
      },
    });
  }

  const result = await updateSnappBranches(vendorId, syncedProducts, 'stock update', () =>
    Promise.all(
      syncedProducts.map(({ sku, stock }) =>
        SnapVariantModel.updateMany({ vendorId, barcode: sku }, { $set: { quantity: stock } }),
      ),
    ),
  );

  // Still surface the skipped items as a failure AFTER the healthy ones were
  // pushed, so callers (e.g. the reconcile sweep) see the batch as incomplete.
  if (skippedBarcodes.length) {
    throw new Error(
      `snapp stock update skipped: ${skippedReasons.slice(0, 5).join(', ')}${
        skippedBarcodes.length > 5 ? ` (+${skippedBarcodes.length - 5})` : ''
      }`,
    );
  }
  return result;
}

/**
 * Set a time-boxed special (discount) price on Snapp. `special_price` arrives in
 * تومان and Snapp's product API works in تومان too, so it is sent as-is (like the
 * regular price). Passing special_price = 0 with no dates clears the discount.
 */
export async function snpSyncSpecialPrice(
  vendorId: string,
  products: {
    sku: string;
    special_price: number;
    special_price_start_at?: string;
    special_price_end_at?: string;
  }[],
) {
  const synced: SnappSyncProduct[] = [];
  const truths = await getSiteTruthMap(products.map((p) => p.sku));
  for (const p of products) {
    const candidates = await SnapVariantModel.find({ vendorId, barcode: p.sku });
    const linkedVariantIds = new Set(
      candidates.map((candidate) => String(candidate.variantId || '')).filter(Boolean),
    );
    if (linkedVariantIds.size > 1 || (linkedVariantIds.size === 0 && candidates.length > 1)) {
      throw new Error(
        `snapp_duplicate_sku_mapping:${vendorId}:${p.sku}:${candidates.map((candidate) => String(candidate.snpProductId)).join(',')}`,
      );
    }
    const s = candidates[0];
    if (!s) {
      throw new Error(`اسنپ: نگاشت SKU پیدا نشد (${vendorId}/${p.sku})`);
    }
    // `stock` and `price` are both required by Snapp's PATCH validation even for
    // discount-only updates (and Snapp checks special_price < price). Resend them
    // from the live site product so the discount push doesn't clobber Snapp's
    // stock/price with stale cached values; fall back to the cache otherwise.
    const siteTruth = truths.get(p.sku) ?? {};
    const baseStock = siteTruth.stock ?? Math.max(0, Math.floor(Number(s.quantity) || 0));
    const basePrice =
      siteTruth.price ?? (Number(s.price) > 0 ? Math.floor(Number(s.price)) : undefined);
    const specialPrice = basePrice
      ? normalizeMarketplaceDiscountToman(basePrice, p.special_price, { allowClear: true })
      : Number(p.special_price) === 0
        ? 0
        : normalizeMarketplacePriceToman(p.special_price);
    synced.push({
      sku: p.sku,
      stock: baseStock,
      ...(basePrice && basePrice > 0 ? { price: basePrice } : {}),
      special_price: specialPrice,
      special_price_stock: baseStock,
      ...(toSnappDate(p.special_price_start_at)
        ? { special_price_start_at: toSnappDate(p.special_price_start_at) }
        : {}),
      ...(toSnappDate(p.special_price_end_at)
        ? { special_price_end_at: toSnappDate(p.special_price_end_at) }
        : {}),
    });
  }

  if (!synced.length) {
    throw new Error(`اسنپ: هیچ واریانت قابل‌ارسالی پیدا نشد (${vendorId})`);
  }

  return updateSnappBranches(vendorId, synced, 'special-price update', () =>
    Promise.all(
      synced.map(({ sku, stock }) =>
        stock === undefined
          ? Promise.resolve(undefined)
          : SnapVariantModel.updateMany({ vendorId, barcode: sku }, { $set: { quantity: stock } }),
      ),
    ),
  );
}

export async function snpSyncPrice(vendorId: string, products: { sku: string; price: number }[]) {
  const syncedProducts: SnappSyncProduct[] = [];
  const localPrices: { sku: string; price: number }[] = [];
  const truths = await getSiteTruthMap(products.map((p) => p.sku));

  for (let index = 0; index < products.length; index++) {
    const { sku: barcode } = products[index];
    const candidates = await SnapVariantModel.find({ vendorId, barcode });
    const linkedVariantIds = new Set(
      candidates.map((candidate) => String(candidate.variantId || '')).filter(Boolean),
    );
    if (linkedVariantIds.size > 1 || (linkedVariantIds.size === 0 && candidates.length > 1)) {
      throw new Error(
        `snapp_duplicate_sku_mapping:${vendorId}:${barcode}:${candidates.map((candidate) => String(candidate.snpProductId)).join(',')}`,
      );
    }
    const s = candidates[0];
    if (!s) {
      throw new Error(`اسنپ: نگاشت SKU پیدا نشد (${vendorId}/${barcode})`);
    }
    const price = normalizeMarketplacePriceToman(products[index].price);
    if (price <= 0) continue;

    // Snapp's PATCH validation requires `stock` on every product entry even when
    // only the price changes (422 code 101002 otherwise). Take the current stock
    // from the live site product so a price push never re-pushes a stale cached
    // quantity; fall back to the cache if the site variant isn't found.
    const siteTruth = truths.get(barcode) ?? {};
    localPrices.push({ sku: barcode, price });
    syncedProducts.push({
      sku: barcode,
      price,
      stock: siteTruth.stock ?? Math.max(0, Math.floor(Number(s.quantity) || 0)),
      special_price_stock: siteTruth.stock ?? Math.max(0, Math.floor(Number(s.quantity) || 0)),
    });
  }

  // Mirror the stock we actually sent, not just the price. Snapp's PATCH carries
  // both fields, so a price push moves the listing's quantity too; caching only
  // the price left `quantity` claiming a number Snapp no longer had, and drift
  // detection compares against that cache — so the divergence was invisible.
  return updateSnappBranches(vendorId, syncedProducts, 'price update', () =>
    Promise.all(
      syncedProducts.map(({ sku, price, stock }) =>
        SnapVariantModel.updateMany(
          { vendorId, barcode: sku },
          { $set: { price, quantity: stock } },
        ),
      ),
    ),
  );
}
