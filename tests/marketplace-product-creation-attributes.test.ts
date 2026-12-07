import { describe, expect, it } from 'vitest';
import {
  normalizeProductCreationAttributeOptions,
  upsertProductCreationAttribute,
} from '../src/views/admin/marketplace-product-creation/product-creation-attributes';

describe('marketplace product-creation required attributes', () => {
  it('normalizes provider option objects and removes duplicate values', () => {
    expect(
      normalizeProductCreationAttributeOptions([
        { id: 1, title_fa: 'مشکی' },
        { value: '1', label: 'تکراری' },
        { id: 2, title: 'سفید' },
      ]),
    ).toEqual([
      { value: '1', label: 'مشکی' },
      { value: '2', label: 'سفید' },
    ]);
  });

  it('updates a required field without creating duplicate attribute rows', () => {
    const attribute = { id: '26', title: 'جنسیت', required: true };
    expect(upsertProductCreationAttribute([], attribute, 'مردانه')).toEqual([
      { id: '26', value: 'مردانه', label: 'جنسیت', required: true },
    ]);
    expect(
      upsertProductCreationAttribute(
        [
          { id: '26', value: 'زنانه' },
          { id: 'material', value: 'چرم' },
        ],
        attribute,
        'مردانه',
      ),
    ).toEqual([
      { id: '26', value: 'مردانه', label: 'جنسیت', required: true },
      { id: 'material', value: 'چرم' },
    ]);
  });
});
