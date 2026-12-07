import { Types } from 'mongoose';
import { PriceHistoryModel } from '@/models/catalog/PriceHistory';
import { currentSiteKey } from '@/services/settings/siteScope';

export type PricePoint = { price: number; at: string };

export type ProductPriceHistory = {
  points: PricePoint[];
  lowestPrice: number;
  highestPrice: number;
  lowestInWindow: number;
  windowDays: number;
};

/**
 * Record one effective-price snapshot for a variant. Fire-and-forget from the
 * variant editor; never throws into the caller.
 */
export async function recordPriceSnapshot(input: {
  productId: Types.ObjectId | string;
  variantId: Types.ObjectId | string;
  sku?: string;
  price: number;
  /** Storefront the price belongs to; defaults to the one serving this process. */
  site?: string;
}): Promise<void> {
  if (!Number.isFinite(input.price) || input.price <= 0) return;
  try {
    await PriceHistoryModel.create({
      productId: new Types.ObjectId(String(input.productId)),
      variantId: new Types.ObjectId(String(input.variantId)),
      sku: input.sku,
      price: Math.round(input.price),
      site: input.site ?? currentSiteKey(),
      at: new Date(),
    });
  } catch {
    // history is best-effort; a failed snapshot must not affect the price update
  }
}

/**
 * Load the recent price trend for a product across all its variants, plus the
 * lowest price within the trailing window (default 90 days).
 */
export async function getProductPriceHistory(
  productId: Types.ObjectId | string,
  opts: { windowDays?: number; limit?: number } = {},
): Promise<ProductPriceHistory | null> {
  const windowDays = opts.windowDays ?? 90;
  const limit = opts.limit ?? 60;
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  // Only this storefront's own price points, plus legacy rows written before the
  // column existed — mixing the other store's numbers would show a trend and a
  // "lowest price" the shopper could never have been offered here.
  const site = currentSiteKey();
  const rows = await PriceHistoryModel.find({
    productId: new Types.ObjectId(String(productId)),
    at: { $gte: since },
    $or: [{ site }, { site: { $exists: false } }, { site: null }],
  })
    .sort({ at: 1 })
    .limit(limit)
    .lean();

  if (!rows.length) return null;

  const points: PricePoint[] = rows.map((row) => ({
    price: row.price,
    at: row.at instanceof Date ? row.at.toISOString() : new Date(row.at).toISOString(),
  }));

  const prices = points.map((point) => point.price);
  const lowestPrice = Math.min(...prices);
  const highestPrice = Math.max(...prices);

  return {
    points,
    lowestPrice,
    highestPrice,
    lowestInWindow: lowestPrice,
    windowDays,
  };
}
