import { describe, expect, it } from 'vitest';
import {
  buildDefaultValues,
  createEmptyVariant,
} from '@/views/admin/catalog/products/save-form-helpers';
import { productSchema } from '@/views/admin/catalog/products/save-schema';

const PRODUCT_TYPE_ID = '507f1f77bcf86cd799439011';
const VARIANT_ID = '507f1f77bcf86cd799439012';

describe('product variant form identity', () => {
  it('rejects invalid API identifiers, slugs and excessive discounts before submit', () => {
    const values = {
      productTypeId: PRODUCT_TYPE_ID,
      title: 'Product',
      slug: 'valid-product',
      status: 'active',
      variants: [
        {
          sku: 'SKU',
          priceModel: 'fixed',
          priceAmount: 100,
          inventoryTracking: 'unit',
          inventoryQuantity: 1,
        },
      ],
    };
    expect(productSchema.safeParse(values).success).toBe(true);
    expect(productSchema.safeParse({ ...values, slug: 'Invalid Slug' }).success).toBe(false);
    expect(productSchema.safeParse({ ...values, categories: ['invalid-id'] }).success).toBe(false);
    expect(
      productSchema.safeParse({
        ...values,
        variants: [{ ...values.variants[0], offerEnabled: true, offerAmount: 101 }],
      }).success,
    ).toBe(false);
    expect(
      productSchema.safeParse({
        ...values,
        variants: [
          { ...values.variants[0], offerEnabled: true, offerAmount: 50, sitePrices: { other: 40 } },
        ],
      }).success,
    ).toBe(false);
  });
  it('keeps an existing variant id from the DTO through form validation', () => {
    const values = buildDefaultValues(
      {
        productTypeId: PRODUCT_TYPE_ID,
        title: 'محصول موجود',
        slug: 'existing-product',
        status: 'active',
        variants: [
          {
            _id: VARIANT_ID,
            sku: 'SKU-1',
            barcode: 'BARCODE-1',
            attributeValues: [{ key: 'weightGrams', value: 500 }],
            price: { model: 'fixed', amount: 100_000 },
            inventory: { trackingUnit: 'unit', quantity: 4 },
            active: true,
          },
        ],
      },
      [{ id: PRODUCT_TYPE_ID, name: 'عمومی', attributes: [] }],
    );

    expect(values.variants[0]._id).toBe(VARIANT_ID);
    const parsed = productSchema.parse(values);
    expect(parsed.variants[0]._id).toBe(VARIANT_ID);
  });

  it('does not assign a client-side id to a new empty variant', () => {
    expect(createEmptyVariant([])).not.toHaveProperty('_id');
  });
});
