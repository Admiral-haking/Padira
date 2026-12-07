import { describe, expect, it } from 'vitest';

import {
  ensureVariantAttributeOptionMaps,
  extractMarketplaceSize,
  mergeInferredVariantAttributeDefs,
} from '@/views/product/variant-display-helpers';

describe('public product variant display helpers', () => {
  it('creates option maps for inferred attributes before variants are projected', () => {
    const maps = new Map<string, Map<string, unknown>>([['color', new Map<string, unknown>()]]);

    ensureVariantAttributeOptionMaps([{ key: 'color' }, { key: 'size' }], maps);

    expect(maps.has('color')).toBe(true);
    expect(maps.has('size')).toBe(true);
  });

  it('does not render the inferred size control twice', () => {
    const definitions = mergeInferredVariantAttributeDefs(
      [],
      [{ key: 'size', label: 'سایز', kind: 'text', variant: true }],
      true,
    );

    expect(definitions.filter((attribute) => attribute.key === 'size')).toHaveLength(1);
  });

  it('normalizes the size token from a Digikala seller display name', () => {
    expect(extractMarketplaceSize('کفش روزمره | مشکی | سایز: ۴۰ | گارانتی اصالت')).toBe('۴۰');
    expect(extractMarketplaceSize('کفش روزمره | مشکی | ۴۱ | گارانتی اصالت')).toBe('۴۱');
    expect(extractMarketplaceSize('کفش روزمره | مشکی')).toBeUndefined();
  });
});
