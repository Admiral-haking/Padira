import axios from 'axios';

import type { VariantConstraint } from './cart-page-types';
import { collectVariantIdentityKeys, normalizeConstraintValue } from './cart-page-helpers';

export async function loadProductVariantConstraints(
  productId: string,
): Promise<Map<string, VariantConstraint>> {
  const response = await axios.get(`/api/catalog/products/${productId}`, {
    headers: { 'Cache-Control': 'no-store' },
  });
  const variants = response.data?.product?.variants;
  const constraints = new Map<string, VariantConstraint>();
  if (!Array.isArray(variants)) return constraints;
  for (const variant of variants) {
    if (!variant || typeof variant !== 'object') continue;
    const record = variant as Record<string, unknown>;
    const keys = collectVariantIdentityKeys(record);
    if (!keys.length) continue;
    const constraint = {
      minimumOrderQuantity: normalizeConstraintValue(record.minimumOrderQuantity),
      maximumOrderQuantity: normalizeConstraintValue(record.maximumOrderQuantity),
    } satisfies VariantConstraint;
    keys.forEach((key) => constraints.set(key, constraint));
  }
  return constraints;
}
