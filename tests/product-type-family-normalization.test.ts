import { describe, expect, it } from 'vitest';
import {
  normalizeColorFamily,
  normalizeProductTypeInput,
} from '@/services/catalog/productTypeService';

describe('product type color family normalization', () => {
  it('maps marketplace aliases to the persisted enum values', () => {
    expect(normalizeColorFamily('charcoal')).toBe('grey');
    expect(normalizeColorFamily('khaki')).toBe('brown');
    expect(normalizeColorFamily('eshterah')).toBe('brown');
    expect(normalizeColorFamily('اشترایی')).toBe('brown');
  });

  it('preserves already canonical families and non-string values', () => {
    expect(normalizeColorFamily('blue')).toBe('blue');
    expect(normalizeColorFamily(undefined)).toBeUndefined();
  });

  it('merges duplicate imported color keys before schema validation', () => {
    const normalized = normalizeProductTypeInput({
      name: 'لباس و کیف',
      attributes: [
        {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          values: [
            { key: 'brown', name: 'قهوه ای', swatches: ['brown'] },
            { key: 'brown', name: 'قهوه‌ای', swatches: ['#795548'] },
          ],
        },
      ],
    }) as any;
    expect(normalized.attributes[0].values).toHaveLength(1);
    expect(normalized.attributes[0].values[0].key).toBe('brown');
    expect(normalized.attributes[0].values[0].swatches).toEqual(['#6D4C41']);
  });
});
