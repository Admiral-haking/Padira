import { Types } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import { scopedToSite } from '@/services/settings/siteScope';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';

export type VariantAvailability = {
  variantId: string;
  /** Sellable quantity right now: base stock minus every channel reservation. */
  available: number;
  /** Deprecated compatibility field; local inventory locks are disabled. */
  frozen: false;
  /** False only when the variant is explicitly inactive. */
  sellable: boolean;
};

/**
 * Live sellable stock for a set of variants. Used by the cart so the quantity
 * stepper is capped by what the server can actually ship, not by the stock
 * snapshot that was on the product page when the item was added.
 */
export async function getVariantAvailability(variantIds: string[]): Promise<VariantAvailability[]> {
  const ids = Array.from(new Set(variantIds.filter((id) => Types.ObjectId.isValid(id))));
  if (ids.length === 0) return [];

  const wanted = new Set(ids);
  const products = await ProductModel.find(
    scopedToSite({ 'variants._id': { $in: ids.map((id) => new Types.ObjectId(id)) } }),
    { 'variants._id': 1, 'variants.inventory': 1, 'variants.active': 1 },
  )
    .lean()
    .exec();

  const rows: VariantAvailability[] = [];
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      const variantId = String(variant._id);
      if (!wanted.has(variantId)) continue;
      const inventory = variant.inventory;
      rows.push({
        variantId,
        available: inventory
          ? computeSellableQuantity({
              baseQuantity: getInventoryBaseQuantity(inventory),
              reservations: getInventoryReservations(inventory),
            })
          : 0,
        frozen: false,
        sellable: variant.active !== false,
      });
    }
  }
  return rows;
}
