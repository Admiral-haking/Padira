import { describe, expect, it } from 'vitest';
import { normalizeColorFamily } from '@/catalog/color-family';
import { buildProductValidator } from '@/catalog/validation/productZod';

describe('marketplace color family aliases', () => {
  it.each(['eshterah', 'eshterai', 'khaki', 'خاکی'])('normalizes %s to brown', (value) => {
    expect(normalizeColorFamily(value)).toBe('brown');
  });

  it('accepts an AI color value with an eshterah family in the product schema', () => {
    const validator = buildProductValidator({
      attributes: [
        {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          variant: true,
          values: [{ key: 'brown', name: 'اشترایی', swatches: ['#8B4513'], family: 'brown' }],
        },
      ],
    } as any);
    const result = validator.variantSchema.safeParse({
      sku: 'test-1',
      attributeValues: [
        {
          key: 'color',
          value: { key: 'brown', name: 'اشترایی', swatches: ['#8B4513'], family: 'eshterah' },
        },
        { key: 'weightGrams', value: 313 },
      ],
      price: { model: 'fixed', amount: 1000, unitOfMeasure: 'unit' },
      inventory: { trackingUnit: 'unit', quantity: 1 },
    });
    expect(result.success).toBe(true);
  });
});
