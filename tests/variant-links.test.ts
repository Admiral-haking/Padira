import { describe, expect, it } from 'vitest';

import { digikalaVariantHref, variantSiteHref } from '@/views/admin/catalog/variants/variant-links';

describe('variant navigation links', () => {
  it('preserves the exact site variant identity and safely encodes the slug', () => {
    expect(variantSiteHref('شال زنانه/رویال', '507f1')).toBe(
      '/product/%D8%B4%D8%A7%D9%84%20%D8%B2%D9%86%D8%A7%D9%86%D9%87%2F%D8%B1%D9%88%DB%8C%D8%A7%D9%84?variantId=507f1',
    );
  });

  it('targets a specific Digikala variant when the id exists', () => {
    expect(digikalaVariantHref(22919865, 84577365)).toBe(
      'https://seller.digikala.com/pwa/product/22919865/variant/84577365',
    );
  });

  it('falls back to the product variants page without inventing an id', () => {
    expect(digikalaVariantHref(22919865)).toBe(
      'https://seller.digikala.com/pwa/product/22919865/variant',
    );
  });
});
