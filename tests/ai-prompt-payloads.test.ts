import { describe, expect, it } from 'vitest';

import {
  clampChatHistory,
  compactCategoriesForPrompt,
  compactDigikalaProduct,
  compactProductTypeForPrompt,
} from '@/ai/prompt-payloads';
import {
  compactDigikalaVariant,
  dgkOfferAmount,
  dgkSellableStock,
  normalizeGeneratedVariants,
} from '@/views/admin/digikala/components/variant-helpers';

describe('prompt payload compaction', () => {
  it('reduces categories to id + path and drops unusable rows', () => {
    const result = compactCategoriesForPrompt([
      {
        id: '66f1a2b3c4d5e6f7a8b9c0d1',
        name: 'قاب و کاور',
        path: 'موبایل > لوازم جانبی > قاب و کاور',
        slug: 'ghab',
        depth: 2,
        isActive: true,
        childCount: 0,
        productTypeName: 'قاب موبایل',
        mediaId: '66f1a2b3c4d5e6f7a8b9c111',
      },
      // inactive: assigning a product here is never a valid answer
      { id: '66f1a2b3c4d5e6f7a8b9c0d2', path: 'بایگانی', isActive: false },
      // duplicate id
      { id: '66f1a2b3c4d5e6f7a8b9c0d1', path: 'تکراری' },
      // not an ObjectId
      { id: 'not-an-id', path: 'نامعتبر' },
    ]);

    expect(result).toEqual([
      { id: '66f1a2b3c4d5e6f7a8b9c0d1', path: 'موبایل > لوازم جانبی > قاب و کاور' },
    ]);
  });

  it('collapses colour values to key=name and omits false flags', () => {
    const compacted = compactProductTypeForPrompt({
      _id: '66f1a2b3c4d5e6f7a8b9c0ff',
      name: 'قاب موبایل',
      attributes: [
        {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          variant: true,
          required: false,
          filterable: true,
          searchable: false,
          values: [
            { key: 'meshki', name: 'مشکی', swatches: ['#111', '#1a1a1a'], family: 'black' },
            { key: 'sefid', name: 'سفید', swatches: ['#fff'], active: false },
          ],
        },
      ],
    });

    const color = compacted?.attributes[0];
    expect(color?.values).toEqual(['meshki=مشکی']); // inactive colour dropped
    expect(color?.variant).toBe(true);
    // storefront-only flags and hex swatches never reach the prompt
    expect(JSON.stringify(compacted)).not.toContain('#1a1a1a');
    expect(JSON.stringify(compacted)).not.toContain('filterable');
    expect(compacted?.attributes[0]).not.toHaveProperty('required');
  });

  it('accepts a product type as a JSON string', () => {
    const compacted = compactProductTypeForPrompt(
      JSON.stringify({ name: 'کفش', attributes: [{ key: 'size', label: 'سایز', kind: 'enum' }] }),
    );
    expect(compacted?.name).toBe('کفش');
    expect(compacted?.attributes).toHaveLength(1);
  });

  it('flattens the Digikala category map and drops marketplace bookkeeping', () => {
    const compacted = compactDigikalaProduct({
      product_id: 18234567,
      title_fa: 'قاب سامسونگ A55',
      title_en: '',
      brand_title_fa: 'سامسونگ',
      main_category_title: { 1: 'موبایل و کالای دیجیتال', 2: 'لوازم جانبی موبایل' },
      product_dimension: { width: 8, length: 16, height: 2, weight: 45 },
      moderation_status: { title: 'تایید شده', status: 'confirmed' },
      importEligibility: { eligible: true, reasons: [] },
      demand_count: 132,
      tags: [],
    });

    expect(compacted?.main_category_title).toBe('موبایل و کالای دیجیتال > لوازم جانبی موبایل');
    expect(compacted?.weight).toBe(45);
    expect(compacted?.dimensions).toBe('8x16x2');
    // empty strings are absent, not serialised as ""
    expect(compacted).not.toHaveProperty('title_en');
    const serialised = JSON.stringify(compacted);
    for (const dropped of ['moderation_status', 'importEligibility', 'demand_count', 'tags']) {
      expect(serialised).not.toContain(dropped);
    }
  });

  it('bounds replayed chat history by turn count and per-turn length', () => {
    const history = Array.from({ length: 12 }, (_, i) => ({
      role: 'user' as const,
      content: `${i}`.padEnd(3000, 'x'),
    }));
    const clamped = clampChatHistory(history);

    expect(clamped).toHaveLength(8);
    // the two most recent turns keep more context than the older ones
    expect(clamped[clamped.length - 1].content.length).toBe(1500);
    expect(clamped[0].content.length).toBe(500);
  });
});

describe('Digikala variant derivation', () => {
  const item = {
    product_variant_id: 44881122,
    id: 992001,
    supplier_code: 'SH-10023',
    title: 'مشکی / سایز M',
    active: true,
    price_sale: 890000,
    marketplace_seller_stock: 12,
    left_consumer: 9,
    maximum_per_order: 3,
    is_in_promotion: true,
    promotion_price: 790000,
    sku_config: { color: 'مشکی', size: 'M' },
  };

  it('sends the variant colour and size the attribute mapping depends on', () => {
    expect(compactDigikalaVariant(item)).toEqual({
      sku: '44881122',
      title: 'مشکی / سایز M',
      color: 'مشکی',
      size: 'M',
    });
  });

  it('only counts a discount when the variant is actually in promotion', () => {
    expect(dgkOfferAmount(item)).toBe(100000);
    expect(dgkOfferAmount({ ...item, is_in_promotion: false })).toBe(0);
    // a promotion price at or above the sale price is not a discount
    expect(dgkOfferAmount({ ...item, promotion_price: 890000 })).toBe(0);
    expect(dgkOfferAmount({ ...item, promotion_price: 0 })).toBe(0);
  });

  it('takes stock from marketplace_seller_stock, matching the other import paths', () => {
    expect(dgkSellableStock(item)).toBe(12);
    expect(dgkSellableStock({ left_consumer: 9 })).toBe(9);
    expect(dgkSellableStock({})).toBe(0);
    expect(dgkSellableStock({ marketplace_seller_stock: -4 })).toBe(0);
  });

  it('derives every marketplace field itself and keeps only the model attributes', () => {
    const [variant] = normalizeGeneratedVariants(
      [
        {
          // values the model must not be trusted for — all of these are ignored
          sku: 'hallucinated',
          barcode: 'wrong',
          priceAmount: 1,
          inventoryQuantity: 999,
          offerEnabled: false,
          attributeValues: { color: 'meshki', size: 'M', weightGrams: 45 },
        },
      ] as any,
      [item],
    );

    expect(variant.sku).toBe('44881122');
    expect(variant.barcode).toBe('SH-10023');
    expect(variant.priceAmount).toBe(890000);
    expect(variant.inventoryQuantity).toBe(12);
    expect(variant.maximumOrderQuantity).toBe(3);
    expect(variant.offerEnabled).toBe(true);
    expect(variant.offerAmount).toBe(100000);
    // the one thing the model genuinely contributes survives
    expect(variant.attributeValues).toEqual({ color: 'مشکی', size: 'M', weightGrams: 45 });
  });

  it('uses Digikala Persian theme labels instead of English colour values', () => {
    const [variant] = normalizeGeneratedVariants(
      [{ attributeValues: { color: 'black', size: 'M', weightGrams: 45 } }] as any,
      [
        {
          ...item,
          sku_config: { color: 'black', size: 'M' },
          theme_values: [{ themeLabel: 'رنگ', themeValue: { titleFa: 'مشکی', titleEn: 'Black' } }],
        },
      ],
    );
    expect(variant.attributeValues.color).toBe('مشکی');
  });
});
