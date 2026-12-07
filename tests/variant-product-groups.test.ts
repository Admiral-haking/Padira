import { describe, expect, it } from 'vitest';

import type { VariantResponse } from '@/views/admin/catalog/variants/type';
import { groupVariantsByProduct } from '@/views/admin/catalog/variants/variant-product-groups';

function variant(id: string, productId: string, title: string) {
  return {
    _id: id,
    displayName: `${title} / ${id}`,
    product: { _id: productId, title, slug: productId, status: 'active' },
  } as VariantResponse;
}

describe('variant product grouping', () => {
  it('groups variants by product while preserving product and variant order', () => {
    const groups = groupVariantsByProduct([
      variant('v2', 'p1', 'کالای اول'),
      variant('v3', 'p2', 'کالای دوم'),
      variant('v1', 'p1', 'کالای اول'),
    ]);

    expect(groups.map((group) => group.productKey)).toEqual(['p1', 'p2']);
    expect(groups[0]?.variants.map((item) => item._id)).toEqual(['v2', 'v1']);
    expect(groups[0]?.productTitle).toBe('کالای اول');
    expect(groups[1]?.variants.map((item) => item._id)).toEqual(['v3']);
  });

  it('does not merge rows that have no product identity', () => {
    const first = variant('v1', '', 'بدون محصول');
    const second = variant('v2', '', 'بدون محصول');

    const groups = groupVariantsByProduct([first, second]);

    expect(groups).toHaveLength(2);
    expect(groups.map((group) => group.productKey)).toEqual(['variant:v1', 'variant:v2']);
  });
});
