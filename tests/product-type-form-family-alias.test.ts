import { describe, expect, it } from 'vitest';
import {
  colorValueFormSchema,
  normalizeColorValueResponse,
} from '@/views/admin/catalog/product-types/product-type-helpers';

describe('product type editor color family aliases', () => {
  it('keeps marketplace aliases as canonical families when reading data', () => {
    expect(
      normalizeColorValueResponse({
        key: 'khaki',
        name: 'خاکی',
        family: 'eshterah',
        swatches: ['#C3B091'],
      })?.family,
    ).toBe('brown');
  });

  it('accepts aliases in the product type color form schema', () => {
    const result = colorValueFormSchema.safeParse({
      key: 'khaki',
      name: 'خاکی',
      family: 'eshterah',
      swatches: [{ value: '#C3B091' }],
    });
    expect(result.success).toBe(true);
    expect(result.success && result.data.family).toBe('brown');
  });
});
