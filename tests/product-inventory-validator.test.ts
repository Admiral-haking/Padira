import { describe, expect, it } from 'vitest';
import { buildProductValidator } from '@/catalog/validation/productZod';
import type { ProductTypeDocument } from '@/models/catalog/ProductType';

const PRODUCT_TYPE_ID = '507f1f77bcf86cd799439011';
const VARIANT_ID = '507f1f77bcf86cd799439012';

function buildPayload(
  quantity: number,
  lowStockThreshold: number,
  trackingUnit: 'unit' | 'pair' | 'kg' | 'g' | 'lb' | 'oz' | 'l' | 'ml' = 'kg',
) {
  return {
    productTypeId: PRODUCT_TYPE_ID,
    title: 'محصول وزنی',
    slug: 'weighted-product',
    attributeValues: [],
    variants: [
      {
        sku: 'WEIGHT-1',
        attributeValues: [{ key: 'weightGrams', value: 1_000 }],
        price: { model: 'fixed', amount: 100_000 },
        inventory: { trackingUnit, quantity, lowStockThreshold },
      },
    ],
  };
}

function validator() {
  return buildProductValidator({
    _id: PRODUCT_TYPE_ID,
    version: 1,
    attributes: [],
  } as unknown as ProductTypeDocument).productSchema;
}

describe('product inventory validation', () => {
  it('accepts finite inventory amounts with up to three decimal places', () => {
    const result = validator().safeParse(buildPayload(0.125, 1.5));

    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as {
        variants: Array<{ inventory: { quantity: number; lowStockThreshold?: number } }>;
      };
      expect(data.variants[0].inventory.quantity).toBe(0.125);
      expect(data.variants[0].inventory.lowStockThreshold).toBe(1.5);
    }
  });

  it.each([
    ['quantity precision', buildPayload(0.0001, 1)],
    ['threshold precision', buildPayload(1, 0.0001)],
    ['infinite quantity', buildPayload(Number.POSITIVE_INFINITY, 1)],
  ])('rejects invalid %s', (_label, payload) => {
    expect(validator().safeParse(payload).success).toBe(false);
  });

  it('keeps countable units whole while allowing fractional continuous units', () => {
    expect(validator().safeParse(buildPayload(0.5, 1, 'kg')).success).toBe(true);
    expect(validator().safeParse(buildPayload(0.5, 1, 'unit')).success).toBe(false);
    expect(validator().safeParse(buildPayload(2, 0.5, 'pair')).success).toBe(false);
    expect(validator().safeParse(buildPayload(2, 1, 'pair')).success).toBe(true);
  });

  it('applies the same unit precision policy to order limits', () => {
    const weighted = buildPayload(2, 1, 'kg');
    Object.assign(weighted.variants[0], {
      minimumOrderQuantity: 0.25,
      maximumOrderQuantity: 2.5,
    });
    expect(validator().safeParse(weighted).success).toBe(true);

    const countable = buildPayload(2, 1, 'unit');
    Object.assign(countable.variants[0], { minimumOrderQuantity: 0.5 });
    expect(validator().safeParse(countable).success).toBe(false);
  });

  it('keeps monetary amounts integer-only', () => {
    const payload = buildPayload(0.125, 1.5);
    payload.variants[0].price.amount = 100_000.5;

    expect(validator().safeParse(payload).success).toBe(false);
  });

  it('preserves a valid existing variant id and rejects malformed ids', () => {
    const payload = buildPayload(0, 0) as ReturnType<typeof buildPayload> & {
      variants: Array<ReturnType<typeof buildPayload>['variants'][number] & { _id?: string }>;
    };
    payload.variants[0]._id = VARIANT_ID;

    const valid = validator().safeParse(payload);
    expect(valid.success).toBe(true);
    if (valid.success) {
      const data = valid.data as { variants: Array<{ _id?: string }> };
      expect(data.variants[0]._id).toBe(VARIANT_ID);
    }

    payload.variants[0]._id = 'fake-variant-id';
    expect(validator().safeParse(payload).success).toBe(false);
  });
});
