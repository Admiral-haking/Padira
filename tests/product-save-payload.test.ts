import { describe, expect, it } from 'vitest';
import { buildVariantSavePayload } from '@/views/admin/catalog/products/product-save-payload';

describe('product save payload builder', () => {
  it('builds a normalized variant payload without mutating the form value', () => {
    const variant = {
      sku: ' SKU-1 ',
      active: true,
      priceModel: 'fixed' as const,
      priceAmount: 120000,
      sitePrices: { padira: 110000 },
      priceUnit: 'unit',
      inventoryTracking: 'unit',
      inventoryQuantity: 3,
      mediaIds: ['m1', 'm1', ''],
      offerEnabled: true,
      offerAmount: 99000,
      offerLabel: 'ویژه',
      offerStartsAt: '2026-10-01',
      offerEndsAt: '',
      attributeValues: {},
    };

    const result = buildVariantSavePayload(variant, [], 0, () => undefined);

    expect(result.valid).toBe(true);
    expect(result.payload).toMatchObject({
      sku: 'SKU-1',
      mediaIds: ['m1'],
      inventory: { quantity: 3 },
      sitePrices: [{ site: 'padira', amount: 110000 }],
      offer: { amount: 99000, label: 'ویژه', startsAt: '2026-10-01' },
    });
    expect(variant.sku).toBe(' SKU-1 ');
  });
});
