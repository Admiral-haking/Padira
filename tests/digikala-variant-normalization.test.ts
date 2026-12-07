import { describe, expect, it } from 'vitest';
import {
  dgkActive,
  dgkColorName,
  dgkSalePriceRial,
  dgkPriceTomanLabel,
  dgkSizeName,
  dgkSellableStock,
  normalizeGeneratedVariants,
  convertNormalizedDigikalaPricesToToman,
  sanitizeGeneratedAttributeValues,
  parseGeneratedProductResponse,
  digikalaSupplierCode,
  digikalaSiteCode,
  normalizeDigikalaSupplierCode,
  normalizeDigikalaVariantItems,
} from '@/views/admin/digikala/components/variant-helpers';
import { applyReservedCodes } from '@/views/admin/digikala/components/compare-variants-helpers';
import { assignReservedCodes } from '@/views/admin/digikala/components/compare-variants-helpers';

describe('Digikala variant normalization', () => {
  it('normalizes seller-code aliases without accepting non-string values', () => {
    expect(digikalaSupplierCode({ seller_code: ' 006-1 ' })).toBe('006-1');
    expect(digikalaSiteCode({ site_supplier_code: ' SITE-1 ' })).toBe('SITE-1');
    expect(normalizeDigikalaSupplierCode({ sellerCode: '006-2' })).toEqual({
      sellerCode: '006-2',
      supplier_code: '006-2',
    });
    expect(digikalaSupplierCode({ seller_code: 6 })).toBe('');
    expect(normalizeDigikalaVariantItems([{ seller_code: ' 006-3 ' }])).toEqual([
      { seller_code: ' 006-3 ', supplier_code: '006-3' },
    ]);
    expect(normalizeDigikalaVariantItems('invalid')).toEqual([]);
  });

  it('uses the cash selling price when price_sale is absent', () => {
    expect(dgkSalePriceRial({ cash_selling_price: 12500000 })).toBe(12500000);
    expect(dgkSalePriceRial({ price_sale: 0, cash_selling_price: 12500000 })).toBe(12500000);
  });

  it('formats Digikala Rial prices as Toman without inventing zero prices', () => {
    expect(dgkPriceTomanLabel(9717500)).toContain('۹۷۱٬۷۵۰');
    expect(dgkPriceTomanLabel(0)).toBe('—');
  });

  it('uses the fallback sale price when deriving an active offer', () => {
    expect(
      normalizeGeneratedVariants(
        [{ sku: '123', attributeValues: {} }],
        [
          {
            product_variant_id: 123,
            cash_selling_price: 12500000,
            promotion_price: 10000000,
            is_in_promotion: true,
          },
        ],
      )[0],
    ).toMatchObject({ priceAmount: 12500000, offerEnabled: true, offerAmount: 2500000 });
  });

  it('converts normalized Rial prices to Toman exactly once', () => {
    const [variant] = convertNormalizedDigikalaPricesToToman([
      { priceAmount: 12500000, offerAmount: 2500000 } as any,
    ]);
    expect(variant).toMatchObject({ priceAmount: 1250000, offerAmount: 250000 });
  });

  it('keeps seller stock authoritative and falls back only when absent', () => {
    expect(dgkSellableStock({ marketplace_seller_stock: 3, left_consumer: 1 })).toBe(3);
    expect(dgkSellableStock({ left_consumer: 2 })).toBe(2);
  });

  it('reads Persian color and size from nested theme values', () => {
    const item = {
      sku_config: { color: 'black', size: '' },
      theme_values: [
        { themeType: 'colored', themeValue: { title_fa: 'مشکی مات' } },
        { themeType: 'sized', themeValue: { titleFa: 'XL' } },
      ],
    };
    expect(dgkColorName(item)).toBe('مشکی مات');
    expect(dgkSizeName(item)).toBe('XL');
  });

  it('does not turn string false into an active variant', () => {
    expect(dgkActive({ active: 'false' })).toBe(false);
    expect(dgkActive({ is_active: 0 })).toBe(false);
    expect(dgkActive({ active: 'true' })).toBe(true);
  });

  it('carries marketplace data into the site variant', () => {
    const [variant] = normalizeGeneratedVariants(
      [{ sku: '123', attributeValues: { weightGrams: 250 } }],
      [
        {
          product_variant_id: 123,
          sku_config: { color: 'black', size: '' },
          theme_values: [{ themeType: 'sized', themeValue: { titleFa: 'XL' } }],
          active: 'false',
          marketplace_seller_stock: 7,
          price_sale: 120000,
        },
      ],
    );
    expect(variant.attributeValues).toMatchObject({ color: 'مشکی', size: 'XL' });
    expect(variant.active).toBe(false);
    expect(variant.inventoryQuantity).toBe(7);
    expect(variant.priceAmount).toBe(120000);
  });

  it('drops react-hook-form validation objects instead of serializing them as colors', () => {
    const invalidColor = { type: 'manual', message: 'رنگ انتخاب‌شده معتبر نیست' };
    const [variant] = normalizeGeneratedVariants(
      [{ sku: '123', attributeValues: { color: invalidColor, weightGrams: 250 } }],
      Array.from({ length: 6 }, (_, index) => ({
        product_variant_id: 123 + index,
        sku_config: { color: 'black', size: '' },
      })),
      {
        attributes: [
          {
            key: 'color',
            kind: 'color',
            values: [{ key: 'black', name: 'مشکی', swatches: ['#000000'] }],
          },
        ],
      },
    );
    expect(sanitizeGeneratedAttributeValues({ color: invalidColor })).toEqual({});
    expect(variant.attributeValues.color).toBe('black');
    expect(typeof variant.attributeValues.color).toBe('string');
  });

  it('recovers JSON wrapped in markdown fences or surrounding text', () => {
    expect(parseGeneratedProductResponse('```json\n{"variants":[]}\n```')).toEqual({
      variants: [],
    });
    expect(parseGeneratedProductResponse('result: {"variants":[]}')).toEqual({ variants: [] });
    expect(parseGeneratedProductResponse('{"variants":')).toEqual({});
  });

  it('restores reserved seller codes after the compare API response arrives', () => {
    const previousWindow = (globalThis as any).window;
    const previousStorage = (globalThis as any).sessionStorage;
    const storage = new Map<string, string>();
    (globalThis as any).window = {};
    (globalThis as any).sessionStorage = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    };
    storage.set(
      'dgk-cmp-codes:22920717',
      JSON.stringify({ reservedCodes: { '84579122': '006-000440' } }),
    );
    try {
      const response = applyReservedCodes(
        { variants: [{ product_variant_id: 84579122 }] },
        '22920717',
      );
      expect((response.variants?.[0] as any).supplier_code).toBe('006-000440');
    } finally {
      (globalThis as any).window = previousWindow;
      (globalThis as any).sessionStorage = previousStorage;
    }
  });

  it('assigns reserved codes only to missing variants in stable order', () => {
    expect(
      assignReservedCodes(
        [
          { id: 1, exists: false },
          { id: 2, exists: true, supplier_code: 'old' },
          { id: 3, exists: false },
        ],
        ['006-1', '006-2'],
      ),
    ).toEqual([
      { id: 1, exists: false, supplier_code: '006-1' },
      { id: 2, exists: true, supplier_code: 'old' },
      { id: 3, exists: false, supplier_code: '006-2' },
    ]);
  });

  it('does not assign AI attributes by array position when variant identity is missing', () => {
    const [first, second] = normalizeGeneratedVariants(
      [
        { attributeValues: { color: 'رنگ اول', weightGrams: 45 } },
        { attributeValues: { color: 'رنگ دوم', weightGrams: 55 } },
      ] as any,
      [
        { product_variant_id: 100, sku_config: { color: 'black' } },
        { product_variant_id: 200, sku_config: { color: 'white' } },
      ],
    );

    expect(first.attributeValues.color).toBe('مشکی');
    expect(second.attributeValues.color).toBe('سفید');
    expect(first.attributeValues.weightGrams).toBe(45);
    expect(second.attributeValues.weightGrams).toBe(45);
  });
});
