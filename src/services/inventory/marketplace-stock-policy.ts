import { Types } from 'mongoose';

import ProductModel from '@/models/catalog/Product';
import { applyMarketplaceSafetyBuffer } from '@/lib/marketplace-stock';
import { getMarketplaceStockBuffer } from '@/services/settings/settingsService';

export const MARKETPLACE_SITE_VARIANT_FROZEN_CODE = 'SITE_VARIANT_FROZEN';
export const MARKETPLACE_SITE_VARIANT_FROZEN_STATUS = 409;

export type MarketplaceSiteVariantPolicyFailure = {
  status: number;
  code: typeof MARKETPLACE_SITE_VARIANT_FROZEN_CODE;
  message: string;
  action: string;
  frozenReason?: string;
};

export async function resolveMarketplaceStockCeiling(input: {
  barcode?: string;
  variantId?: unknown;
}): Promise<{
  ceiling: number;
  frozen: boolean;
  variantId: string;
  active?: boolean;
  frozenReason?: string;
}> {
  const variantId = String(input.variantId ?? '').trim();
  const barcode = String(input.barcode ?? '').trim();
  const match = variantId
    ? Types.ObjectId.isValid(variantId)
      ? { 'variants._id': new Types.ObjectId(variantId) }
      : null
    : barcode
      ? { 'variants.barcode': barcode }
      : null;
  if (!match) throw new Error('marketplace_site_variant_missing');

  const rows = await ProductModel.aggregate<{
    variantId: unknown;
    quantity?: number;
    frozen?: boolean;
    active?: boolean;
    frozenReason?: string;
  }>([
    { $unwind: '$variants' },
    { $match: match },
    {
      $project: {
        _id: 0,
        variantId: '$variants._id',
        quantity: '$variants.inventory.quantity',
        active: '$variants.active',
      },
    },
    { $limit: 2 },
  ]).exec();
  if (rows.length === 0) throw new Error('marketplace_site_variant_missing');
  if (rows.length > 1) throw new Error('marketplace_site_variant_ambiguous');
  const row = rows[0];
  return {
    variantId: String(row.variantId),
    // `inventory.frozen` is legacy metadata and is deliberately ignored. Risk
    // analysis is warning-only; a stale flag must never block a stock push or
    // turn a real positive quantity into an artificial zero.
    frozen: false,
    ceiling: applyMarketplaceSafetyBuffer(row.quantity, getMarketplaceStockBuffer()),
    ...(row.active === false ? { active: false } : {}),
  };
}

/**
 * A local inventory freeze is deliberately fail-closed, but it must not be
 * reported as a Digikala/provider lock. The old shared sentence sent operators
 * to the marketplace even when the request had never left our application.
 */
export function marketplaceSiteVariantPolicyFailure(
  site: Pick<
    Awaited<ReturnType<typeof resolveMarketplaceStockCeiling>>,
    'frozen' | 'active' | 'frozenReason'
  >,
): MarketplaceSiteVariantPolicyFailure | null {
  void site;
  // Kept as a compatibility boundary for existing routes. Local variant
  // freezes no longer exist as a blocking policy; only provider responses may
  // reject a marketplace mutation.
  return null;
}

export function marketplaceStockPolicyMessage(error: unknown): string {
  return error instanceof Error && error.message === 'marketplace_site_variant_ambiguous'
    ? 'بارکد به چند تنوع سایت متصل است؛ موجودی مثبت مسدود شد.'
    : 'این کالا تنوع معتبر و یکتایی در سایت ندارد؛ فقط موجودی صفر مجاز است.';
}
