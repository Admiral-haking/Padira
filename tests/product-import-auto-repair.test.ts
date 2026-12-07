import { describe, expect, it, vi } from 'vitest';
import { buildAttributePayload } from '@/views/admin/catalog/products/save-attribute-payload';
import { repairImportedCatalogueValues } from '@/services/catalog/productService';
import { buildProductValidator } from '@/catalog/validation/productZod';
import { findMatchingImportedSpecification } from '@/views/admin/catalog/products/product-import-mapping';
import { matchImportedLocalVariant } from '@/services/digikala/import-linkage';
import { buildImportedSitePrices } from '@/views/admin/catalog/products/save-form-helpers';
import { formatAttributeDisplayValue } from '@/views/admin/catalog/products/product-normalizers';
import { buildImportedAttributeValues } from '@/views/admin/catalog/products/product-import-attribute-mapping';
import { buildKnownColorRepairs } from '@/views/admin/catalog/products/ai-product-repair';
import { buildMissingAttributeValuesUpdate } from '@/views/admin/catalog/products/ai-product-value-sync';
import { buildImportedSitePricesFromRows } from '@/services/digikala/product-import-pricing';
import { normalizeDigikalaProductForPrompt } from '@/services/digikala/product-prompt-source';

describe('Digikala product import automatic catalogue repair', () => {
  it('materializes per-site prices from imported data or the real variant price', () => {
    expect(buildImportedSitePrices({}, 971750)).toEqual({
      'ghalb-dovom': 971750,
      'saraye-hamid': 971750,
    });
    expect(
      buildImportedSitePrices({ sitePrices: [{ site: 'ghalb-dovom', amount: 900000 }] }, 971750),
    ).toEqual({ 'ghalb-dovom': 900000, 'saraye-hamid': 971750 });
    expect(buildImportedSitePrices({}, 0)).toEqual({});
  });

  it('maps seller-panel labels to stable site price keys', () => {
    expect(
      buildImportedSitePricesFromRows([
        { vendorId: 'پادیرا شاپ', price: 1100000 },
        { vendorId: 'پادیرا فروشگاه دوم شاپ', price: 1250000 },
        { vendorId: 'آلما استایل', price: 999000 },
      ]),
    ).toEqual([
      { site: 'ghalb-dovom', amount: 1100000 },
      { site: 'saraye-hamid', amount: 1250000 },
    ]);
  });

  it('keeps color matching and both seller prices when cached rows have multiple vendors', () => {
    const imported = normalizeDigikalaProductForPrompt(
      {
        id: 123,
        title_fa: 'کالای تست',
        colors: [{ title: 'قهوه‌ای' }],
        variants: [{ id: 456, price: { selling_price: 1000000, rrp_price: 1200000 } }],
      },
      {
        cachedVariants: {
          '456': { displayNames: ['کالای تست | قهوه ای | سایز: 38'] },
        },
        sitePrices: {
          '456': [
            { site: 'ghalb-dovom', amount: 1100000 },
            { site: 'saraye-hamid', amount: 1250000 },
          ],
        },
      },
    );

    expect(imported.variants[0].color).toBe('قهوه‌ای');
    expect(imported.variants[0].sitePrices).toEqual([
      { site: 'ghalb-dovom', amount: 1100000 },
      { site: 'saraye-hamid', amount: 1250000 },
    ]);
  });

  it('renders color keys as catalog names instead of technical keys', () => {
    const color = {
      key: 'color',
      label: 'رنگ',
      kind: 'color' as const,
      variant: true,
      values: [
        { key: 'black', name: 'مشکی', aliases: ['سیاه'], swatches: ['#000000'] },
        { key: 'orange', name: 'نارنجی', swatches: ['#FF8800'] },
      ],
    };

    expect(formatAttributeDisplayValue(color, 'black')).toBe('مشکی');
    expect(formatAttributeDisplayValue(color, 'orange')).toBe('نارنجی');
    expect(formatAttributeDisplayValue(color, ['black', 'orange'])).toBe('مشکی, نارنجی');
  });

  it('does not assign the first source specification to an unnamed attribute', () => {
    const source = new Map([
      ['جنس', 'نخی'],
      ['وزن', '۲۵۰ گرم'],
    ]);

    expect(findMatchingImportedSpecification({}, source)).toBeUndefined();
    expect(findMatchingImportedSpecification({ key: 'material' }, source)).toBeUndefined();
    expect(findMatchingImportedSpecification({ title: 'جنس' }, source)).toBe('نخی');
  });

  it('maps imported variant and global attributes independently of render state', () => {
    const result = buildImportedAttributeValues({
      attributes: [
        {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          variant: true,
          values: [{ key: 'black', name: 'مشکی', swatches: ['#000000'] }],
        },
        { key: 'material', label: 'جنس', kind: 'text', variant: false },
      ],
      variants: [{ color: 'مشکی', size: 'فری سایز' }],
      specifications: new Map([['جنس', 'نخی']]),
    });

    expect(result.variant).toEqual([{ color: 'black' }]);
    expect(result.global).toEqual({ material: 'نخی' });
  });

  it('returns only unambiguous persisted color-key repairs', () => {
    expect(
      buildKnownColorRepairs(
        { productTypeId: 'type-1', variants: [{ attributeValues: { color: 'مشکی' } }] },
        [
          {
            id: 'type-1',
            attributes: [{ key: 'color', kind: 'color', values: [{ key: 'black', name: 'مشکی' }] }],
          },
        ],
      ),
    ).toEqual([{ path: 'variants.0.attributeValues.color', current: 'مشکی', nextKey: 'black' }]);
  });

  it('adds missing observed color values with a deterministic swatch', () => {
    const result = buildMissingAttributeValuesUpdate(
      { attributes: [{ key: 'color', label: 'رنگ', kind: 'color', values: [] }] },
      [{ attributeValues: { color: 'سبز آبی' } }],
    );
    expect(result?.additions).toEqual(['رنگ: سبز آبی']);
    expect(result?.attributes[0].values[0].key).toBe('sabz-abi');
    expect(result?.attributes[0].values[0].swatches[0]).toMatch(/^(#[0-9A-F]{6}|hsl\(.+\))$/i);
  });

  it('never falls back to array order when linking imported variants', () => {
    const variants = [
      { _id: 'local-a', sku: '100', barcode: 'seller-a' },
      { _id: 'local-b', sku: '200', barcode: 'seller-b' },
    ];

    expect(
      matchImportedLocalVariant(variants, { supplierCode: 'missing', digikalaVariantId: '999' }),
    ).toBeUndefined();
    expect(
      matchImportedLocalVariant(variants, { supplierCode: 'seller-b', digikalaVariantId: '100' })
        ?._id,
    ).toBe('local-b');
    expect(
      matchImportedLocalVariant(variants, { supplierCode: '', digikalaVariantId: '200' })?._id,
    ).toBe('local-b');
  });

  it('preserves an unknown imported value for deterministic server repair', () => {
    const setError = vi.fn();
    const result = buildAttributePayload(
      { color: 'سبز آبی روشن' },
      [
        {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          required: true,
          variant: true,
          values: [{ key: 'meshki', name: 'مشکی', swatches: ['#000000'] }],
        },
      ],
      setError,
      'variants.0.attributeValues',
      { allowUnknownCatalogValues: true },
    );

    expect(result.success).toBe(true);
    expect(result.data).toEqual([{ key: 'color', value: 'سبز آبی روشن' }]);
    expect(setError).not.toHaveBeenCalled();
  });

  it('accepts object-shaped AI color values without converting them to empty strings', () => {
    const result = buildAttributePayload(
      { color: { key: 'ignored-ai-key', name: 'آبی کاربنی', swatches: ['آبی'] } },
      [{ key: 'color', label: 'رنگ', kind: 'color', required: true, variant: true, values: [] }],
      vi.fn(),
      'variants.0.attributeValues',
      { allowUnknownCatalogValues: true },
    );

    expect(result).toEqual({
      success: true,
      data: [{ key: 'color', value: 'آبی کاربنی' }],
    });
  });

  it('keeps strict validation for non-import callers', () => {
    const setError = vi.fn();
    const result = buildAttributePayload(
      { size: '47' },
      [{ key: 'size', label: 'سایز', kind: 'enum', enumValues: ['45', '46'] }],
      setError,
      'attributeValues',
    );

    expect(result.success).toBe(false);
    expect(result.data).toEqual([]);
    expect(setError).toHaveBeenCalledWith('attributeValues.size', 'گزینه انتخاب‌شده معتبر نیست');
  });

  it('repairs colors and expands size values without changing the type structure', () => {
    const attributes: any[] = [
      {
        key: 'color',
        label: 'رنگ',
        kind: 'color',
        variant: true,
        values: [
          { key: 'brown', name: 'قهوه ای', swatches: ['brown'] },
          { key: 'brown', name: 'قهوه‌ای', swatches: ['#795548'] },
        ],
      },
      {
        key: 'size',
        label: 'سایز',
        kind: 'enum',
        variant: true,
        required: true,
        enumValues: ['فری سایز'],
      },
      { key: 'material', label: 'جنس', kind: 'text', variant: false },
    ];
    const payload: any = {
      attributeValues: [{ key: 'material', value: 'نخی' }],
      variants: [
        {
          sku: '84578081',
          attributeValues: [
            { key: 'color', value: 'سبز آبی روشن' },
            { key: 'size', value: ' 42 ' },
          ],
        },
        {
          sku: '84578728',
          attributeValues: [
            { key: 'color', value: 'قهوه‌ای' },
            { key: 'size', value: 'فری سایز' },
          ],
        },
      ],
    };

    const repaired = repairImportedCatalogueValues(attributes, payload);

    expect(repaired.changed).toBe(true);
    expect(
      repaired.attributes.map((attribute) => [attribute.key, attribute.kind, attribute.variant]),
    ).toEqual(attributes.map((attribute) => [attribute.key, attribute.kind, attribute.variant]));

    const color = repaired.attributes.find((attribute) => attribute.key === 'color')!;
    expect(color.values?.filter((value) => value.key === 'brown')).toHaveLength(1);
    expect(
      color.values?.every((value) =>
        value.swatches.every((swatch) => /^#[0-9A-F]{6}$/.test(swatch)),
      ),
    ).toBe(true);
    const importedColor = color.values?.find((value) => value.name === 'سبز آبی روشن');
    expect(importedColor).toBeDefined();
    expect(payload.variants[0].attributeValues[0].value).toBe(importedColor?.key);
    expect(payload.variants[1].attributeValues[0].value).toBe('brown');

    const size = repaired.attributes.find((attribute) => attribute.key === 'size')!;
    expect(size.enumValues).toEqual(['فری سایز', '42']);
    expect(payload.variants[0].attributeValues[1].value).toBe('42');
    expect(payload.attributeValues).toEqual([{ key: 'material', value: 'نخی' }]);

    const validator = buildProductValidator({ attributes: repaired.attributes } as any);
    expect(
      validator.productSchema.safeParse({
        productTypeId: '507f1f77bcf86cd799439011',
        title: 'شال زنانه تست',
        slug: 'digikala-import-test',
        status: 'draft',
        attributeValues: payload.attributeValues,
        variants: payload.variants.map((variant: any) => ({
          ...variant,
          attributeValues: [...variant.attributeValues, { key: 'weightGrams', value: 313 }],
          price: { model: 'fixed', amount: 1_000_000, unitOfMeasure: 'unit' },
          inventory: { trackingUnit: 'unit', quantity: 2 },
          active: true,
        })),
      }).success,
    ).toBe(true);
  });
});
