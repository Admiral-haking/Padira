import { Types } from 'mongoose';
import { InvoiceModel } from '@/models/orders/Invoice';
import ProductModel from '@/models/catalog/Product';
import { scopedToSite } from '@/services/settings/siteScope';

export type RecommendationAlgo = 'copurchase' | 'category' | 'curated' | 'explicit_bundle';

export type RankedRecommendation = {
  productId: string;
  algo: RecommendationAlgo;
};

const MAX_CONTEXT_PRODUCTS = 30;

function toValidObjectIds(ids: string[]): Types.ObjectId[] {
  return ids
    .filter((id) => Types.ObjectId.isValid(id))
    .slice(0, MAX_CONTEXT_PRODUCTS)
    .map((id) => new Types.ObjectId(id));
}

// "Bought together" signal from real invoices: given the products in a cart (or
// a PDP), find what other products co-occur in the same orders, most frequent
// first. Draft/canceled/refunded invoices carry no purchase intent and are excluded.
export async function coPurchasedProductIds(
  contextProductIds: string[],
  limit: number,
): Promise<string[]> {
  const ids = toValidObjectIds(contextProductIds);
  if (ids.length === 0 || limit <= 0) return [];

  const rows = await InvoiceModel.aggregate<{ _id: Types.ObjectId; count: number }>([
    {
      $match: {
        status: { $nin: ['draft', 'canceled', 'refunded'] },
        'lines.productId': { $in: ids },
      },
    },
    { $unwind: '$lines' },
    { $match: { 'lines.productId': { $nin: ids } } },
    { $group: { _id: '$lines.productId', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: limit },
  ]);

  return rows.map((row) => row._id.toString());
}

// Same-category fallback for carts with no co-purchase history yet: in-stock
// active products sharing a category with the context products, newest first.
async function categoryFallbackProductIds(
  contextProductIds: string[],
  excludeProductIds: Set<string>,
  limit: number,
): Promise<string[]> {
  const ids = toValidObjectIds(contextProductIds);
  if (ids.length === 0 || limit <= 0) return [];

  const contextProducts = await ProductModel.find({ _id: { $in: ids } })
    .select({ categories: 1 })
    .lean<{ categories?: Types.ObjectId[] }[]>();

  const categoryIds = new Set<string>();
  contextProducts.forEach((product) => {
    (product.categories ?? []).forEach((category) => categoryIds.add(category.toString()));
  });
  if (categoryIds.size === 0) return [];

  const excluded = [...excludeProductIds]
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));

  const rows = await ProductModel.find(
    scopedToSite({
      status: 'active',
      _id: { $nin: [...ids, ...excluded] },
      categories: { $in: [...categoryIds].map((id) => new Types.ObjectId(id)) },
      variants: {
        $elemMatch: { active: true, 'inventory.quantity': { $gt: 0 } },
      },
    }),
  )
    .select({ _id: 1 })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .lean<{ _id: Types.ObjectId }[]>();

  return rows.map((row) => row._id.toString());
}

// Ranked recommendation ids for a cart: real co-purchase signal first, then
// same-category fill, tagged with the algorithm that produced each id so the
// caller can log measurable impressions/clicks per algo.
export async function rankCartRecommendations(
  cartProductIds: string[],
  limit: number,
): Promise<RankedRecommendation[]> {
  const ranked: RankedRecommendation[] = [];
  const seen = new Set<string>(cartProductIds);

  const coPurchased = await coPurchasedProductIds(cartProductIds, limit);
  for (const productId of coPurchased) {
    if (seen.has(productId)) continue;
    seen.add(productId);
    ranked.push({ productId, algo: 'copurchase' });
  }

  if (ranked.length < limit) {
    const fallback = await categoryFallbackProductIds(cartProductIds, seen, limit - ranked.length);
    for (const productId of fallback) {
      if (seen.has(productId)) continue;
      seen.add(productId);
      ranked.push({ productId, algo: 'category' });
    }
  }

  return ranked.slice(0, limit);
}
