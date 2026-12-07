import { Get, PATCH } from '@/services/http/client';
import BslVariantModel from '@/models/basalaam/variants';
import { bslBearerHeader } from './auth';
import { bslApiRoutes, BSL_PRODUCT_STATUS } from '@/basalaam/constants/route';
import { logErrorLater } from '@/observability/error-log';
import { bslCreateDiscount } from './discount';
import {
  normalizeMarketplaceDiscountToman,
  normalizeMarketplaceStock,
  tomanToRial,
} from '@/services/marketplace/validation';
import {
  executeMarketplaceMutation,
  marketplaceErrorDetails,
  pollMarketplaceReadback,
  withMarketplaceRetry,
} from '@/services/marketplace/adapter-contract';

function marketplaceErrorMessage(error: any, fallback: string) {
  const details =
    typeof error?.data === 'string'
      ? error.data
      : error?.data?.message || error?.data?.error || error?.message;
  return `${fallback}${error?.status ? ` ${error.status}` : ''}${details ? `: ${details}` : ''}`;
}

/**
 * Pull the per-product results out of a batch-updates response. Basalam returns
 * an array of `{ id, has_error, error_message }` (sometimes wrapped in
 * `{ data }` / `{ products }` / `{ result }`); when a product fails the HTTP
 * call still succeeds, so the only way to detect a rejected price/stock is to
 * inspect this list. Returns the products that reported `has_error`.
 */
function batchUpdateErrors(res: any): Array<{ id?: number; error_message?: string }> {
  const list: any[] = Array.isArray(res) ? res : (res?.data ?? res?.products ?? res?.result ?? []);
  if (!Array.isArray(list)) return [];
  return list.filter((p) => p?.has_error);
}

function findBasalamStock(value: unknown, variationId?: number): number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const row = value as Record<string, unknown>;
  const id = Number(row.id ?? row.variation_id ?? row.variant_id);
  const isTarget = variationId === undefined || id === variationId;
  if (isTarget) {
    for (const key of ['stock', 'quantity', 'inventory']) {
      const raw = row[key];
      const numeric = Number(
        typeof raw === 'object' && raw
          ? ((raw as any).stock ?? (raw as any).quantity ?? (raw as any).inventory)
          : raw,
      );
      if (Number.isFinite(numeric)) return Math.max(0, Math.floor(numeric));
    }
  }
  // Basalam uses both `variant` (product response) and `variants`/`variations`
  // (other endpoints). Missing the singular form makes a valid variation
  // read-back fall through to the product-level inventory, which can be zero.
  for (const key of [
    'data',
    'result',
    'product',
    'products',
    'variant',
    'variants',
    'variations',
  ]) {
    const child = row[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        const found = findBasalamStock(item, variationId);
        if (found !== undefined) return found;
      }
    } else {
      const found = findBasalamStock(child, variationId);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

export function findBasalamPrice(value: unknown, variationId?: number): number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const row = value as Record<string, unknown>;
  const id = Number(row.id ?? row.variation_id ?? row.variant_id);
  const isTarget = variationId === undefined || id === variationId;
  if (isTarget) {
    // `selling_price`/`price` can be a discounted or display price. The
    // regular price mutation writes `primary_price`, so accepting another
    // field here can falsely confirm a read-back with the wrong business
    // value. Discount read-back has its own extractor below.
    for (const key of ['primary_price']) {
      const numeric = Number(row[key]);
      if (Number.isFinite(numeric) && numeric > 0) return Math.floor(numeric);
    }
  }
  for (const key of [
    'data',
    'result',
    'product',
    'products',
    'variant',
    'variants',
    'variations',
  ]) {
    const child = row[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        const found = findBasalamPrice(item, variationId);
        if (found !== undefined) return found;
      }
    } else {
      const found = findBasalamPrice(child, variationId);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

function findBasalamDiscountPrice(value: unknown, variationId?: number): number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const row = value as Record<string, unknown>;
  const id = Number(row.id ?? row.variation_id ?? row.variant_id);
  if (variationId === undefined || id === variationId) {
    for (const key of [
      'discounted_price',
      'promotion_price',
      'special_price',
      'selling_price',
      'price',
    ]) {
      const numeric = Number(row[key]);
      if (Number.isFinite(numeric) && numeric > 0) return Math.floor(numeric);
    }
  }
  for (const key of [
    'data',
    'result',
    'product',
    'products',
    'variant',
    'variants',
    'variations',
  ]) {
    const child = row[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        const found = findBasalamDiscountPrice(item, variationId);
        if (found !== undefined) return found;
      }
    } else {
      const found = findBasalamDiscountPrice(child, variationId);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/**
 * Apply price and/or stock to the products behind a barcode using Basalam's
 * official bulk product update (SDK `update_bulk_products`).
 *
 * Why not the per-product PATCH: setting stock on a variation does NOT un-archive
 * a product that was auto-UNPUBLISHED when it hit 0 stock, and re-publishing it
 * with a separate PATCH re-validates the WHOLE product and 422s intermittently.
 * `batch-updates` applies status + price + stock together server-side in one call
 * and reports a per-product `has_error`, so price and stock can no longer land
 * half-applied (the symptom: prices/stock "getting messed up" in bulk edits).
 *
 * Prices are sent in ریال (تومان ×10); locally we store تومان.
 */
async function bslBatchApply(
  vendorId: string,
  barcode: string,
  changes: { priceToman?: number; stock?: number },
  source: string,
): Promise<
  | {
      observedStock?: number;
      observedPrice?: number;
      readback: { verified: boolean };
    }
  | undefined
> {
  const items = await BslVariantModel.find({ vendorId, barcode });
  if (!items.length) {
    throw new Error(`باسلام: نگاشت بارکد پیدا نشد (${vendorId}/${barcode})`);
  }

  const { headers, vendor_id } = await bslBearerHeader(vendorId);

  // Guard against zeroing prices: a missing/invalid/0 site price must NEVER be
  // pushed as primary_price (Basalam would set the item to 0 تومان). If a price
  // update is requested with a non-positive value, drop the price field entirely
  // — and if that was the only change, skip the call. (This is the "نصف اقلام
  // قیمتشون صفر شده" bug: callers normalize price to Math.max(...,0), so a stale
  // 0 silently reached here.)
  let priceRial: number | undefined;
  if (changes.priceToman !== undefined) {
    const toman = Math.round(Number(changes.priceToman) || 0);
    if (toman > 0) {
      priceRial = tomanToRial(toman);
    } else {
      logErrorLater({
        category: 'sync',
        source: `basalaam.${source}`,
        error: new Error('bsl price update skipped: non-positive price'),
        metadata: { vendorId, barcode, priceToman: changes.priceToman },
      });
    }
  }
  const priceRequestedButInvalid = changes.priceToman !== undefined && priceRial === undefined;
  // Basalam stock is a whole-unit field. Normalize at the final adapter boundary
  // as well as in callers so no direct/legacy path can send or cache a fraction.
  const stock = changes.stock === undefined ? undefined : normalizeMarketplaceStock(changes.stock);
  // Price was the only requested change and it's invalid → nothing safe to send.
  if (priceRequestedButInvalid && stock === undefined) return;
  // A positive stock should also bring the product out of the archive; we never
  // force-publish on a price-only change or when stock is 0.
  const republish = typeof stock === 'number' && stock > 0;

  // One entry per Basalam product. Records carrying a variation id update the
  // variation; product-level records (no variation) update the product directly.
  const byProduct = new Map<number, any>();
  for (const rec of items) {
    if (!rec.bslProductId) continue;
    if (!byProduct.has(rec.bslProductId)) {
      const entry: any = { id: rec.bslProductId };
      if (republish) entry.status = BSL_PRODUCT_STATUS.PUBLISHED;
      byProduct.set(rec.bslProductId, entry);
    }
    const entry = byProduct.get(rec.bslProductId);
    if (rec.bslVariantId) {
      const v: any = { id: rec.bslVariantId };
      if (priceRial !== undefined) v.primary_price = priceRial;
      if (stock !== undefined) v.stock = stock;
      (entry.variants ||= []).push(v);
    } else {
      if (priceRial !== undefined) entry.primary_price = priceRial;
      if (stock !== undefined) entry.stock = stock;
    }
  }

  const data = [...byProduct.values()];
  if (!data.length) return undefined;
  let observedRows: Array<{ actual?: number; actualPrice?: number }> = [];

  const readbackRows = () =>
    Promise.all(
      items
        .filter((item) => item.bslProductId)
        .map(async (item) => {
          const live = await Get<any>(bslApiRoutes.product(item.bslProductId), headers);
          return {
            item,
            actual: findBasalamStock(live, item.bslVariantId || undefined),
            actualPrice: findBasalamPrice(live, item.bslVariantId || undefined),
          };
        }),
    );

  try {
    // Basalam rate-limits hard ("درخواست بیش از حد"), and a 429 here is NOT a
    // rejection of the values — it is "come back later". With no retry every
    // throttled call was a stock update that silently never landed, and the
    // outbox simply re-sent it on the next cycle, adding to the same pressure.
    // Two short waits absorb the burst the way the Digikala push already does.
    const mutation = await executeMarketplaceMutation({
      execute: async () => {
        const response = await PATCH(bslApiRoutes.batch_updates(vendor_id), { data }, headers);
        const failed = batchUpdateErrors(response);
        if (failed.length) {
          throw new Error(
            `bsl ${source} failed: ${failed
              .map((f) => `#${f.id ?? '?'} ${f.error_message ?? 'خطای نامشخص'}`)
              .join('; ')}`,
          );
        }
        return response;
      },
      readback: stock === undefined && priceRial === undefined ? undefined : () => readbackRows(),
      matches:
        stock === undefined && priceRial === undefined
          ? undefined
          : (rows) =>
              rows.every(
                (row) =>
                  (stock === undefined || (row.actual !== undefined && row.actual === stock)) &&
                  (priceRial === undefined || row.actualPrice === priceRial),
              ),
      describeMismatch: (rows) =>
        `basalam_readback_mismatch:${vendorId}:${barcode}:` +
        rows
          .map(
            (row, index) =>
              `product=${items[index]?.bslProductId ?? 'unknown'}` +
              `:variant=${items[index]?.bslVariantId ?? 'product'}` +
              `:expectedStock=${stock ?? 'unchanged'}` +
              `:observedStock=${row.actual ?? 'missing'}` +
              `:expectedPriceRial=${priceRial ?? 'unchanged'}` +
              `:observedPriceRial=${row.actualPrice ?? 'missing'}`,
          )
          .join('|') +
        ':unit=priceRial,stockUnits:readbackAttempts=5',
      attempts: 3,
      baseDelayMs: 2000,
      readbackAttempts: 5,
      readbackDelayMs: 800,
    });
    observedRows = (mutation.observed ?? []) as Array<{ actual?: number; actualPrice?: number }>;
  } catch (err: any) {
    // Some Basalam products accept the bulk envelope but leave a variation's
    // stock unchanged. Retry only this verified read-back mismatch through the
    // variation endpoint, using the exact product/variation IDs from Mongo.
    // Never treat the fallback as success without a second read-back.
    if (
      err instanceof Error &&
      err.message.includes('basalam_readback_mismatch') &&
      (stock !== undefined || priceRial !== undefined)
    ) {
      try {
        await withMarketplaceRetry({
          operation: async () => {
            for (const item of items.filter((row) => row.bslProductId)) {
              const variationId = Number(item.bslVariantId);
              const body: Record<string, number> = {};
              if (stock !== undefined) body.stock = stock;
              if (priceRial !== undefined) body.primary_price = priceRial;
              await PATCH(
                bslApiRoutes.patch_product(
                  item.bslProductId,
                  Number.isFinite(variationId) && variationId > 0 ? variationId : null,
                ),
                body,
                headers,
              );
            }
          },
          attempts: 2,
          baseDelayMs: 1000,
        });
        const fallbackRows = await pollMarketplaceReadback({
          read: readbackRows,
          matches: (rows) =>
            rows.every(
              (row) =>
                (stock === undefined || row.actual === stock) &&
                (priceRial === undefined || row.actualPrice === priceRial),
            ),
          attempts: 4,
          delayMs: 1000,
        });
        observedRows = fallbackRows;
      } catch (fallbackError) {
        if (Number((fallbackError as { status?: unknown })?.status) === 404) {
          await BslVariantModel.deleteMany({
            vendorId,
            bslProductId: { $in: items.map((item) => item.bslProductId).filter(Boolean) },
            bslVariantId: { $in: items.map((item) => item.bslVariantId).filter(Boolean) },
          });
        }
        // Preserve the original mismatch and include the fallback failure in
        // the upstream log; the caller must still see a failed operation.
        err = new Error(
          `${err.message}; direct_variation_fallback_failed: ${fallbackError instanceof Error ? fallbackError.message : String(fallbackError)}`,
        );
      }
    }
    if (observedRows.length) {
      // Fallback succeeded and has already been read back. Continue to cache
      // mirroring below instead of entering the failure branch.
    } else {
      if (!(err instanceof Error && err.message.startsWith(`bsl ${source} failed`))) {
        const message = marketplaceErrorMessage(err, `bsl ${source} failed`);
        logErrorLater({
          category: 'sync',
          source: `basalaam.${source}`,
          error: err,
          metadata: {
            platform: 'basalam',
            operation: source,
            vendorId,
            barcode,
            changes,
            request: data,
            response: err?.data,
            ...marketplaceErrorDetails(err),
          },
        });
        throw new Error(message);
      }
      throw err;
    }
  }

  // Mirror the applied values into our cache only after Basalam accepted them.
  const set: Record<string, number> = {};
  if (stock !== undefined) set.quantity = stock;
  // Only mirror the price when a valid (positive) one was actually sent.
  if (priceRial !== undefined) set.price = Math.round(Number(changes.priceToman) || 0);
  if (Object.keys(set).length) {
    await BslVariantModel.updateMany({ vendorId, barcode }, { $set: set });
  }
  const readbackVerified =
    observedRows.length > 0 &&
    observedRows.every(
      (row) =>
        (stock === undefined || row.actual === stock) &&
        (priceRial === undefined || row.actualPrice === priceRial),
    );
  return {
    observedStock:
      stock !== undefined &&
      observedRows.length &&
      observedRows.every((row) => row.actual === stock)
        ? stock
        : undefined,
    observedPrice:
      priceRial !== undefined &&
      observedRows.length &&
      observedRows.every((row) => row.actualPrice === priceRial)
        ? Math.floor(priceRial / 10)
        : undefined,
    readback: { verified: readbackVerified },
  };
}

export async function bslVariantUpdate(vendorId: string, barcode: string, stock: number) {
  return bslBatchApply(vendorId, barcode, { stock }, 'stock-update');
}
export async function bslVariantSkuUpdate(
  vendorId: string,
  sku: string,
  product_id: number,
  variant_id: number,
) {
  const { headers } = await bslBearerHeader(vendorId);

  await executeMarketplaceMutation({
    execute: () => PATCH(bslApiRoutes.patch_product(product_id, variant_id), { sku }, headers),
    attempts: 3,
    baseDelayMs: 700,
  });
}
/**
 * Apply a discount on Basalam to the products behind a barcode. Basalam models
 * discounts as a PERCENT off the product's `primary_price` via the dedicated
 * discounts API (create_discount) — NOT as a writable `price` field on the
 * variation endpoint (that field is read-only in the SDK schema and silently
 * ignored). We convert the requested discounted price to a percent off the
 * stored `primary_price` and register it through that API.
 */
export async function bslVariantDiscountUpdate(
  vendorId: string,
  barcode: string,
  discountedPrice: number,
  startsAt?: string,
  endsAt?: string,
) {
  const items = await BslVariantModel.find({ vendorId, barcode });
  if (!items.length) {
    throw new Error(`باسلام: نگاشت barcode پیدا نشد (${vendorId}/${barcode})`);
  }

  // Distinct products to discount, with the original price we discount FROM.
  const byProduct = new Map<number, number>();
  for (const item of items) {
    const primary = Number(item.price) || 0;
    if (primary > 0) byProduct.set(item.bslProductId, primary);
  }

  if (!byProduct.size) {
    throw new Error(`باسلام: قیمت پایه معتبر برای تخفیف پیدا نشد (${vendorId}/${barcode})`);
  }

  const confirmations: Array<{ productId: number; requestedPrice: number; observedPrice: number }> =
    [];
  const startMs = startsAt ? new Date(startsAt).getTime() : NaN;
  const endMs = endsAt ? new Date(endsAt).getTime() : NaN;
  const activeDays =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
      ? Math.max(1, Math.ceil((endMs - startMs) / 86400000))
      : undefined;
  for (const [bslProductId, primaryPrice] of byProduct) {
    const normalizedDiscount = normalizeMarketplaceDiscountToman(primaryPrice, discountedPrice);
    const percent = Math.round((1 - normalizedDiscount / primaryPrice) * 100);
    if (percent < 1 || percent > 99) {
      throw new Error('درصد تخفیف باسلام باید بین ۱ تا ۹۹ باشد (نسبت به قیمت اصلی)');
    }
    const matchesBasalamPercent = (value: unknown) => {
      const actualRial = findBasalamDiscountPrice(value);
      if (!Number.isFinite(actualRial)) return false;
      const actualPrice = Math.floor(Number(actualRial) / 10);
      // Basalam applies an integer percent in rial, then converts back to
      // toman. Allow only the small conversion/rounding drift around the
      // requested amount; a larger drift is a real read-back failure.
      return actualPrice >= normalizedDiscount && actualPrice - normalizedDiscount <= 1000;
    };
    try {
      await executeMarketplaceMutation({
        execute: () =>
          bslCreateDiscount(vendorId, {
            product_ids: [bslProductId],
            discount_percent: percent,
            ...(activeDays ? { active_days: activeDays } : {}),
          }),
        attempts: 3,
        baseDelayMs: 1000,
      });
      const { headers } = await bslBearerHeader(vendorId);
      const readBack = await pollMarketplaceReadback({
        read: () => Get<any>(bslApiRoutes.product(bslProductId), headers),
        matches: matchesBasalamPercent,
        describeMismatch: (value) => {
          const actualRial = findBasalamDiscountPrice(value);
          const actualPrice = Number.isFinite(actualRial)
            ? Math.floor(Number(actualRial) / 10)
            : undefined;
          return `basalam_discount_readback_mismatch:${vendorId}:${bslProductId}:${normalizedDiscount}:${actualPrice ?? 'missing'}`;
        },
        attempts: 6,
        delayMs: 1000,
      });
      const actualRial = findBasalamDiscountPrice(readBack);
      const actualPrice = Number.isFinite(actualRial)
        ? Math.floor(Number(actualRial) / 10)
        : undefined;
      if (
        actualPrice === undefined ||
        actualPrice < normalizedDiscount ||
        actualPrice - normalizedDiscount > 1000
      ) {
        throw new Error(
          `basalam_discount_readback_mismatch:${vendorId}:${bslProductId}:${normalizedDiscount}:${actualPrice ?? 'missing'}`,
        );
      }
      await BslVariantModel.updateMany(
        { vendorId, barcode, bslProductId },
        { $set: { specialPrice: actualPrice } },
      );
      confirmations.push({
        productId: bslProductId,
        requestedPrice: normalizedDiscount,
        observedPrice: actualPrice,
      });
      await new Promise((res) => setTimeout(res, 500));
    } catch (err: any) {
      // A missing product/discount endpoint is a real failed mutation. Do not
      // swallow 404s: doing so made the admin see «موفق» while Basalam had not
      // applied anything.
      const message = marketplaceErrorMessage(err, 'bsl discount update failed');
      console.error(message);
      throw new Error(message);
    }
  }
  return { ok: true, marketplace: 'bsl' as const, confirmations };
}

export async function bslVariantPriceUpdate(
  vendorId: string,
  barcode: string,
  /** New price in تومان (the unit stored locally / used by the site). */
  priceToman: number,
) {
  // The only writable price field is `primary_price` in ریال (تومان ×10);
  // discounts go through create_discount. Applied via batch-updates so price
  // can't land half-applied next to a stock change.
  await bslBatchApply(vendorId, barcode, { priceToman }, 'price-update');
}
