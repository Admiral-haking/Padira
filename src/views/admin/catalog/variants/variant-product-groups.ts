import type { VariantResponse } from './type';

export type VariantProductGroup = {
  productKey: string;
  productId?: string;
  productTitle: string;
  variants: VariantResponse[];
};

/**
 * Groups only the rows currently returned by the server. The product identity
 * is deliberately part of the key: two rows with the same title but no
 * product id must not be merged into one product by the UI.
 */
export function groupVariantsByProduct(rows: VariantResponse[]): VariantProductGroup[] {
  const groups = new Map<string, VariantProductGroup>();

  for (const variant of rows) {
    const productId = String(variant.product?._id ?? '').trim();
    const productKey = productId ? productId : `variant:${variant._id}`;
    const current = groups.get(productKey);

    if (current) {
      current.variants.push(variant);
      continue;
    }

    groups.set(productKey, {
      productKey,
      productId: productId || undefined,
      productTitle: variant.product?.title?.trim() || 'کالای بدون عنوان',
      variants: [variant],
    });
  }

  return [...groups.values()];
}
