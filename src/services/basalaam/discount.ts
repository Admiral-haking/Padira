import { POST, DELETE } from '@/services/http/client';
import { bslApiRoutes } from '@/basalaam/constants/route';
import { bslBearerHeader } from './auth';
import { executeMarketplaceMutation } from '@/services/marketplace/adapter-contract';

/**
 * Basalam product discounts (SDK docs section 5): create_discount / delete_discount.
 * A discount is applied to a set of products by percentage (and an optional active
 * window). Endpoint path follows the v1 gateway convention; confirm against the
 * gateway reference if Basalam changes it.
 */

export type BslCreateDiscount = {
  product_ids: number[];
  /** Discount percent, 1..99. */
  discount_percent: number;
  /** Optional active-window length in days (SDK `active_days`). */
  active_days?: number;
};

export async function bslCreateDiscount(vendorId: string, request: BslCreateDiscount) {
  const { headers, vendor_id } = await bslBearerHeader(vendorId);
  // Schema per the official SDK (CreateDiscountRequestSchema): the product ids
  // live INSIDE `product_filter`, and the active window is `active_days` (a day
  // count) — NOT a flat `product_ids` / `active_from`/`active_to`. Sending the old
  // flat shape made Basalam reject the discount: the cause of
  // «تخفیف باسلام اعمال نمی‌شود».
  const body = {
    product_filter: { product_ids: request.product_ids },
    discount_percent: Math.max(1, Math.min(99, Math.floor(request.discount_percent))),
    ...(request.active_days ? { active_days: Math.max(1, Math.floor(request.active_days)) } : {}),
  };
  const mutation = await executeMarketplaceMutation({
    execute: () =>
      POST<Record<string, unknown>>(bslApiRoutes.create_discount(vendor_id), body, headers),
    attempts: 3,
    baseDelayMs: 700,
  });
  const response = mutation.response as any;
  const errors = Array.isArray(response)
    ? response.filter((item) => item?.has_error || item?.error)
    : [];
  if (!response || errors.length || response.has_error === true || response.success === false) {
    throw new Error(`bsl discount rejected: ${JSON.stringify(response ?? {})}`);
  }
  return response;
}

export async function bslDeleteDiscount(vendorId: string, product_ids: number[]) {
  const { headers, vendor_id } = await bslBearerHeader(vendorId);
  // DeleteDiscountRequestSchema also wraps the ids in product_filter.
  const mutation = await executeMarketplaceMutation({
    execute: () =>
      DELETE<Record<string, unknown>>(bslApiRoutes.delete_discount(vendor_id), headers, {
        product_filter: { product_ids },
      }),
    attempts: 3,
    baseDelayMs: 700,
  });
  return mutation.response;
}
