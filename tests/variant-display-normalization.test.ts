import { describe, expect, it } from 'vitest';

import { buildColorMap, canonicalizeColorInput } from '@/services/catalog/product-color';

describe('variant display normalization', () => {
  it('maps common imported English colors to the database color catalog', () => {
    const attribute = {
      key: 'color',
      label: 'رنگ',
      kind: 'color' as const,
      values: [{ key: 'black', name: 'مشکی', swatches: ['#000000'], active: true }],
    };

    const result = canonicalizeColorInput('black', attribute, buildColorMap(attribute), '84577476');

    expect(result?.colorKey).toBe('black');
    expect(result?.colorName).toBe('مشکی');
    expect(result?.colorSwatches).toEqual(['#000000']);
  });
});
