import { describe, expect, it } from 'vitest';
import { normalizeAIProductFormValue } from '@/views/admin/catalog/products/ai-form-value-normalizer';

describe('AI product form value normalizer', () => {
  it.each([
    ['variants.0.inventoryTracking', 'عدد', 'unit'],
    ['variants.0.inventoryTracking', 'جفت', 'pair'],
    ['variants.0.priceUnit', 'کیلوگرم', 'kg'],
    ['variants.0.priceUnit', 'میلی لیتر', 'ml'],
    ['variants.0.priceModel', 'قیمت ثابت', 'fixed'],
    ['variants.0.priceModel', 'per unit', 'per_unit'],
    ['status', 'پیش نویس', 'draft'],
    ['variants.0.active', 'فعال', true],
    ['variants.0.offerEnabled', 'خیر', false],
  ])('normalizes %s=%s to a schema value', (path, value, expected) => {
    expect(normalizeAIProductFormValue(path, value)).toBe(expected);
  });

  it('does not rewrite unrelated catalogue values', () => {
    expect(normalizeAIProductFormValue('variants.0.attributeValues.color', 'سبز آبی')).toBe(
      'سبز آبی',
    );
  });

  it('normalizes enum fields inside a grouped variant object', () => {
    expect(
      normalizeAIProductFormValue('variants.0', {
        priceModel: 'قیمت ثابت',
        priceUnit: 'عدد',
        inventoryTracking: 'جفت',
        attributeValues: { color: 'سبز آبی' },
      }),
    ).toEqual({
      priceModel: 'fixed',
      priceUnit: 'unit',
      inventoryTracking: 'pair',
      attributeValues: { color: 'سبز آبی' },
    });
  });
});
