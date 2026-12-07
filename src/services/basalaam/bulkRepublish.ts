import ProductModel from '@/models/catalog/Product';
import { Get, PATCH } from '@/services/http/client';
import { logErrorLater } from '@/observability/error-log';
import {
  normalizeMarketplacePriceToman,
  normalizeMarketplaceStock,
  tomanToRial,
} from '@/services/marketplace/validation';
import { executeMarketplaceMutation } from '@/services/marketplace/adapter-contract';

import BslVariantModel from '@/models/basalaam/variants';
import { bslApiRoutes, BSL_PRODUCT_STATUS } from '@/basalaam/constants/route';
import { bslBearerHeader } from './auth';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';

/** One planned change row, shown to the admin before any push (پیش‌نمایش). */
export type BslBulkPlanItem = {
  bslProductId: number;
  bslVariantId: number | null;
  barcode: string;
  displayName: string;
  /** Current cached Basalam price → the connected site price it will become (تومان). */
  currentPrice: number;
  newPrice: number;
  currentStock: number;
  newStock: number;
};

export type BslBulkProgress = {
  considered: number;
  processed: number;
  republished: number;
  pricesSynced: number;
  stockSynced: number;
  errorCount: number;
};

export type BslBulkRepublishResult = {
  dryRun: boolean;
  processed: number;
  considered: number;
  /** Products taken out of the archive + updated successfully. */
  republished: number;
  pricesSynced: number;
  stockSynced: number;
  errors: { bslProductId: number; barcode: string; reason: string }[];
  plan: BslBulkPlanItem[];
  /** Raw Basalam request+response from the first batch, for debugging. */
  sample?: { request?: unknown; response?: unknown };
};

type PerProduct = {
  bslProductId: number;
  /** Variation-level updates (products WITH variations). */
  variants: { id: number; primary_price: number; stock: number }[];
  /** Product-level update (products with NO variation row). */
  product?: { primary_price: number; stock: number };
  /** Cache writes to apply when the product update succeeds. */
  cache: { _id: any; bslVariantId: number | null; priceToman: number; stock: number }[];
  barcode: string;
};

export function extractBasalamPrimaryPrice(
  value: unknown,
  variantId?: number | null,
): number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const row = value as Record<string, unknown>;
  const id = Number(row.id ?? row.variation_id ?? row.variant_id);
  const isTarget = variantId === null || variantId === undefined || id === variantId;
  if (isTarget) {
    const price = Number(row.primary_price);
    if (Number.isFinite(price) && price > 0) return Math.floor(price);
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
        const found = extractBasalamPrimaryPrice(item, variantId);
        if (found !== undefined) return found;
      }
    } else {
      const found = extractBasalamPrimaryPrice(child, variantId);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

function extractBasalamStock(value: unknown, variantId?: number | null): number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const row = value as Record<string, unknown>;
  const id = Number(row.id ?? row.variation_id ?? row.variant_id);
  if (variantId === null || variantId === undefined || id === variantId) {
    for (const key of ['stock', 'quantity', 'inventory']) {
      const raw = row[key];
      const numeric = Number(typeof raw === 'object' && raw ? (raw as any).stock : raw);
      if (Number.isFinite(numeric)) return normalizeMarketplaceStock(numeric);
    }
  }
  for (const key of ['data', 'result', 'product', 'products', 'variants', 'variations']) {
    const child = row[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        const found = extractBasalamStock(item, variantId);
        if (found !== undefined) return found;
      }
    } else {
      const found = extractBasalamStock(child, variantId);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/**
 * Bulk un-archive + price/stock sync, using Basalam's official bulk update
 * endpoint (SDK `update_bulk_products`):
 *
 *   PATCH /v1/vendors/{vendor_id}/products/batch-updates?continue_on_error=true
 *   { data: [ { id, status: PUBLISHED, primary_price?, stock?,
 *               variants: [ { id, primary_price, stock } ] } ] }
 *
 * One call per chunk sets status (un-archive) + price + stock together and
 * returns per-product { has_error, error_message } — so an archived product is
 * published and priced in the same atomic request, and real failure reasons are
 * surfaced. Basalam's API is in ریال, so the site price (تومان) is sent ×10.
 *
 * `dryRun` previews the plan without sending anything.
 */
export async function bslBulkRepublishAndSyncPrice(
  vendorId: string,
  dryRun = false,
  onProgress?: (progress: BslBulkProgress) => void,
): Promise<BslBulkRepublishResult> {
  const { headers, vendor_id } = dryRun
    ? { headers: {} as Record<string, string>, vendor_id: 0 }
    : await bslBearerHeader(vendorId);

  // Only linked records — an unlinked Basalam variant has no site price to copy.
  const items = await BslVariantModel.find({ vendorId, variantId: { $ne: null } });

  const result: BslBulkRepublishResult = {
    dryRun,
    processed: 0,
    considered: items.length,
    republished: 0,
    pricesSynced: 0,
    stockSynced: 0,
    errors: [],
    plan: [],
    sample: {},
  };

  const emitProgress = () =>
    onProgress?.({
      considered: result.considered,
      processed: result.processed,
      republished: result.republished,
      pricesSynced: result.pricesSynced,
      stockSynced: result.stockSynced,
      errorCount: result.errors.length,
    });

  // Resolve site price/stock per linked variant and group by Basalam product.
  const groups = new Map<number, PerProduct>();

  for (const item of items) {
    const { bslProductId, bslVariantId, productId, variantId, barcode } = item;
    result.processed += 1;

    let sitePrice: number | undefined;
    let siteStock = 0;
    try {
      const product = await ProductModel.findOne(
        { _id: productId, 'variants._id': variantId },
        { 'variants.$': 1 },
      ).lean();
      const sv = product?.variants?.[0];
      if (sv) {
        sitePrice = normalizeMarketplacePriceToman(sv.price?.amount);
        siteStock = normalizeMarketplaceStock(
          computeSellableQuantity({
            baseQuantity: getInventoryBaseQuantity(sv.inventory),
            reservations: getInventoryReservations(sv.inventory),
          }),
        );
      }
    } catch (err: any) {
      result.errors.push({
        bslProductId,
        barcode: barcode ?? '',
        reason: `خطا در خواندن واریانت سایت: ${err?.message ?? err}`,
      });
      continue;
    }

    if (sitePrice === undefined || sitePrice <= 0) {
      result.errors.push({
        bslProductId,
        barcode: barcode ?? '',
        reason: 'قیمت واریانت متصل در سایت یافت نشد یا صفر است',
      });
      continue;
    }

    if (dryRun) {
      result.plan.push({
        bslProductId,
        bslVariantId,
        barcode: barcode ?? '',
        displayName: item.displayName ?? '',
        currentPrice: Number(item.price) || 0,
        newPrice: sitePrice,
        currentStock: Number(item.quantity) || 0,
        newStock: siteStock,
      });
      result.pricesSynced += 1;
      result.stockSynced += 1;
      if (!groups.has(bslProductId)) groups.set(bslProductId, {} as PerProduct);
      continue;
    }

    // Basalam is in ریال → site تومان ×10.
    const priceRial = tomanToRial(sitePrice);
    let group = groups.get(bslProductId);
    if (!group) {
      group = { bslProductId, variants: [], cache: [], barcode: barcode ?? '' };
      groups.set(bslProductId, group);
    }
    if (bslVariantId) {
      group.variants.push({ id: bslVariantId, primary_price: priceRial, stock: siteStock });
    } else {
      group.product = { primary_price: priceRial, stock: siteStock };
    }
    group.cache.push({
      _id: item._id,
      bslVariantId: bslVariantId ?? null,
      priceToman: sitePrice,
      stock: siteStock,
    });
  }

  if (dryRun) {
    result.republished = groups.size;
    emitProgress();
    return result;
  }

  // Apply via Basalam's official bulk update (batch-updates?continue_on_error=true).
  // Each chunk is ONE call that sets status=PUBLISHED (un-archive) + price + stock
  // for every product together and returns a per-product { id, has_error,
  // error_message }. continue_on_error means a single bad product never aborts the
  // rest of its chunk, and we wrap each chunk so a transport/HTTP failure on one
  // chunk doesn't abort the remaining chunks either — so "اگه وسطش خطا خورد" the
  // run keeps going and only the failed products land in `errors`.
  const CHUNK_SIZE = 50;
  const productList = [...groups.values()];
  let authBlocked = false;

  for (let start = 0; start < productList.length && !authBlocked; start += CHUNK_SIZE) {
    const chunk = productList.slice(start, start + CHUNK_SIZE);

    const data = chunk.map((g) => {
      const entry: any = { id: g.bslProductId, status: BSL_PRODUCT_STATUS.PUBLISHED };
      if (g.variants.length) {
        entry.variants = g.variants.map((v) => ({
          id: v.id,
          primary_price: v.primary_price,
          stock: v.stock,
        }));
      } else if (g.product) {
        entry.primary_price = g.product.primary_price;
        entry.stock = g.product.stock;
      }
      return entry;
    });

    let res: any;
    try {
      const mutation = await executeMarketplaceMutation({
        execute: () => PATCH(bslApiRoutes.batch_updates(vendor_id), { data }, headers),
        attempts: 3,
        baseDelayMs: 1000,
      });
      res = mutation.response;
      if (result.sample && !result.sample.response)
        result.sample = { request: { data }, response: res };
    } catch (err: any) {
      if (err?.status === 401) {
        authBlocked = true;
        break;
      }
      // Whole-chunk failure (e.g. 5xx/timeout): record each product as failed and
      // move on to the next chunk instead of aborting the entire run.
      const reason = `باسلام رد کرد (${err?.status ?? '?'}): ${err?.data?.messages?.[0]?.message ?? err?.data?.detail ?? err?.data?.message ?? err?.message ?? 'نامشخص'}`;
      for (const g of chunk) {
        result.errors.push({ bslProductId: g.bslProductId, barcode: g.barcode, reason });
      }
      emitProgress();
      continue;
    }

    // Map per-product results back by id so one product's error_message doesn't
    // mark the others as failed.
    const list: any[] = Array.isArray(res)
      ? res
      : (res?.data ?? res?.products ?? res?.result ?? []);
    const failedById = new Map<number, string>();
    if (Array.isArray(list)) {
      for (const p of list) {
        if (p?.has_error) {
          failedById.set(Number(p.id), p.error_message ?? 'نامشخص');
        }
      }
    }

    for (const g of chunk) {
      const failure = failedById.get(g.bslProductId);
      if (failure) {
        result.errors.push({
          bslProductId: g.bslProductId,
          barcode: g.barcode,
          reason: `باسلام رد کرد: ${failure}`,
        });
        continue;
      }
      try {
        const live = await Get<any>(bslApiRoutes.product(g.bslProductId), headers);
        for (const c of g.cache) {
          const actual = extractBasalamStock(live, c.bslVariantId);
          if (actual === undefined || actual !== c.stock) {
            throw new Error(
              `basalam_bulk_stock_readback_mismatch:${g.bslProductId}:${c.bslVariantId ?? 'product'}:${c.stock}:${actual ?? 'missing'}`,
            );
          }
          const actualPrice = extractBasalamPrimaryPrice(live, c.bslVariantId);
          const expectedPriceRial = tomanToRial(c.priceToman);
          if (actualPrice === undefined || actualPrice !== expectedPriceRial) {
            throw new Error(
              `basalam_bulk_price_readback_mismatch:${g.bslProductId}:${c.bslVariantId ?? 'product'}:${expectedPriceRial}:${actualPrice ?? 'missing'}:unit=priceRial`,
            );
          }
        }
      } catch (error: any) {
        result.errors.push({
          bslProductId: g.bslProductId,
          barcode: g.barcode,
          reason: `باسلام read-back ناموفق: ${error?.message ?? error}`,
        });
        continue;
      }
      result.republished += 1;
      for (const c of g.cache) {
        await BslVariantModel.updateOne(
          { _id: c._id },
          { $set: { price: c.priceToman, quantity: c.stock } },
        );
        result.pricesSynced += 1;
        result.stockSynced += 1;
      }
    }

    emitProgress();
    await new Promise((r) => setTimeout(r, 300));
  }

  if (authBlocked) {
    result.errors.unshift({
      bslProductId: 0,
      barcode: '',
      reason:
        'توکن باسلام نامعتبر است و رد می‌شود (۴۰۱ invalid authorization header). توکن فعلی منقضی/باطل شده — لطفاً از پنل توسعه‌دهندگان باسلام توکن جدید بگیرید و از دکمهٔ «ذخیره توکن» دوباره ثبت کنید. تا قبل از آن هیچ تغییری روی باسلام اعمال نمی‌شود.',
    });
  }

  emitProgress();
  return result;
}
