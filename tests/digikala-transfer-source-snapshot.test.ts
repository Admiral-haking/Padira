import { describe, expect, it } from 'vitest';
import { planDigikalaTransfer } from '@/services/digikala/transfer-planner';
import { sourceSnapshotVariantsToTransferRows } from '@/services/digikala/transfer-source-snapshot';
import { mergeDigikalaProductCreationSource } from '@/services/digikala/transfer-source-snapshot';

const snapshot = {
  version: 2 as const,
  sourceVendorId: 'source-1',
  productId: '22319744',
  fetchedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  fingerprint: 'source-fingerprint',
  product: { title: 'کفش', packageDimensions: { weight: 1, width: 10, length: 20, height: 5 } },
  variants: [
    {
      id: 101,
      product_variant_id: 101,
      supplier_code: '001-1',
      price_sale: 55_000_000,
      marketplace_seller_stock: 2,
      active: true,
      color_id: 7,
      size_id: 16,
    },
  ],
  fieldPresence: {},
};

describe('Digikala transfer source snapshot and planner', () => {
  it('hydrates package dimensions and product identity from be-seller source data', () => {
    const product = mergeDigikalaProductCreationSource(
      { title: 'کفش', product_id: '23029251' },
      {
        productId: 23029251,
        brand: 'متفرقه',
        brand_id: 719,
        category_id: 9906,
        category: { id: 9906, title: 'کفش روزمره مردانه', theme: 'sized' },
        product_dimension: { width: 21, length: 32, height: 12, weight: 350 },
        attributes: [{ id: 27, value: [1646] }],
      },
    );

    expect(product).toMatchObject({
      brand_title: 'متفرقه',
      brand_id: 719,
      category_id: 9906,
      packageDimensions: { width: 21, length: 32, height: 12, weight: 350 },
      package_weight: 350,
      attributes: [{ id: 27, value: [1646] }],
    });
  });

  it('converts source fields to transfer rows without losing identity', () => {
    expect(sourceSnapshotVariantsToTransferRows(snapshot)[0]).toMatchObject({
      product_variant_id: 101,
      supplier_code: '001-1',
      price: 5_500_000,
      stock: 2,
      source_snapshot_fingerprint: 'source-fingerprint',
    });
  });

  it('blocks incomplete source rows instead of inventing values', () => {
    const result = planDigikalaTransfer({
      sourceSnapshot: { ...snapshot, variants: [{ product_variant_id: 101, price_sale: 0 }] },
      targetVendorId: 'target-1',
      rules: { variantTheme: 'colored', sizeGuide: { required: false, fields: [] } } as any,
    });
    expect(result.state).toBe('needs_input');
    expect(result.issues.map((issue) => issue.field)).toEqual(
      expect.arrayContaining(['supplier_code', 'price', 'stock', 'color']),
    );
  });

  it('keeps variant-level data independent and accepts zero stock', () => {
    const result = planDigikalaTransfer({
      sourceSnapshot: {
        ...snapshot,
        variants: [
          { product_variant_id: 101, supplier_code: '001-1', price: 1, stock: 0, color_id: 7 },
          { product_variant_id: 102, supplier_code: '001-2', price: 1, stock: 3, color_id: 8 },
        ],
      },
      targetVendorId: 'target-1',
      rules: { variantTheme: 'colored', sizeGuide: { required: false, fields: [] } } as any,
    });
    expect(result.state).toBe('ready');
    expect(result.variants.map((row) => row.stock)).toEqual([0, 3]);
  });

  it('maps a source color label to the real destination theme value', () => {
    const result = planDigikalaTransfer({
      sourceSnapshot: {
        ...snapshot,
        variants: [
          {
            product_variant_id: 101,
            supplier_code: '001-1',
            price: 1,
            stock: 0,
            color: 'قهوه ای روشن',
          },
        ],
      },
      targetVendorId: 'target-1',
      rules: {
        variantTheme: 'colored',
        themes: [
          {
            id: 3,
            type: 'colored',
            values: [{ id: 77, titleFa: 'قهوه‌ای روشن' }],
          },
        ],
        sizeGuide: { required: false, fields: [] },
      } as any,
    });
    expect(result.state).toBe('ready');
    expect(result.variants[0]?.color_id).toBe(77);
  });

  it('preserves nested source color and size fields for an existing product transfer', () => {
    const nestedSnapshot = {
      ...snapshot,
      product: { title: 'کفش' },
      variants: [
        {
          id: 101,
          product_variant_id: 101,
          seller_code: '001-1',
          price_sale: 10_000_000,
          marketplace_seller_stock: 1,
          sku_config: { color: 'مشکی', size: '۴۲' },
        },
      ],
    };
    const row = sourceSnapshotVariantsToTransferRows(nestedSnapshot)[0];
    expect(row).toMatchObject({
      supplier_code: '001-1',
      color: 'مشکی',
      size: '۴۲',
      price: 1_000_000,
      stock: 1,
    });
  });

  it('extracts source theme IDs from the seller API sku_config themes shape', () => {
    const sourceShapedSnapshot = {
      ...snapshot,
      variants: [
        {
          id: 90134895,
          product_variant_id: 90134895,
          supplier_code: '001-2845235',
          price_sale: 55_000_000,
          marketplace_seller_stock: 2,
          sku_config: {
            color: 'سفید',
            size: '44',
            themes: [
              { theme_id: 7, theme_value_id: 2, label: 'رنگ', value: 'سفید' },
              { theme_id: 16, theme_value_id: 100091, label: 'سایز', value: '44' },
            ],
          },
        },
      ],
    };

    expect(sourceSnapshotVariantsToTransferRows(sourceShapedSnapshot)[0]).toMatchObject({
      source_color_id: 2,
      source_size_id: 100091,
      color_id: 2,
      size_id: 100091,
      color: 'سفید',
      size: '44',
    });
  });

  it('hydrates labels and seller code from nested seller API theme/detail shapes', () => {
    const [row] = sourceSnapshotVariantsToTransferRows({
      ...snapshot,
      variants: [
        {
          id: 90134895,
          sku_config: {
            themes: [
              {
                theme_id: 7,
                theme_value_id: 2,
                theme_type: 'colored',
                themeValue: { id: 2, titleFa: 'سفید' },
              },
              {
                theme_id: 16,
                theme_value_id: 100091,
                theme_type: 'sized',
                themeValue: { id: 100091, titleFa: '۴۴' },
              },
            ],
          },
          seller: { code: '001-2845235' },
          price_sale: 55_000_000,
          marketplace_seller_stock: 2,
        },
      ],
    });

    expect(row).toMatchObject({
      supplier_code: '001-2845235',
      color: 'سفید',
      size: '۴۴',
      color_id: 2,
      size_id: 100091,
    });
  });

  it('keeps canonical theme labels, IDs, guide values, price and zero stock in bulk rows', () => {
    const [row] = sourceSnapshotVariantsToTransferRows({
      ...snapshot,
      variants: [
        {
          product_variant_id: 90134895,
          supplier_code: '001-2845235',
          price: 6_995_000,
          stock: 0,
          active: false,
          theme_values: [
            { theme_id: 7, theme_value_id: 2, theme_type: 'colored', label: 'سفید' },
            { theme_id: 16, theme_value_id: 100091, theme_type: 'sized', label: '۴۴' },
          ],
          size_guide: [{ id: 'foot_length', value: 27.9 }],
        },
      ],
    });

    expect(row).toMatchObject({
      product_variant_id: 90134895,
      supplier_code: '001-2845235',
      color: 'سفید',
      size: '۴۴',
      color_id: 2,
      size_id: 100091,
      price: 6_995_000,
      stock: 0,
      active: false,
      size_guide: [{ id: 'foot_length', value: 27.9 }],
    });
  });

  it('treats enriched detail fields as snapshot completeness', () => {
    const [row] = sourceSnapshotVariantsToTransferRows({
      ...snapshot,
      variants: [
        {
          id: 90134895,
          sku_config: {
            themes: [{ theme_id: 16, theme_value_id: 100091, theme_type: 'sized', value: '44' }],
          },
          seller: { code: '001-2845235' },
          size_guide: [{ id: 'foot_length', value: 27.9 }],
        },
      ],
      fieldPresence: {
        ...snapshot.fieldPresence,
        supplier_code: 'present',
        size: 'present',
        size_guide: 'present',
      },
    });

    expect(row).toMatchObject({
      supplier_code: '001-2845235',
      size: '44',
      size_guide: [{ id: 'foot_length', value: 27.9 }],
    });
  });

  it('requires a size guide for each variant when the destination requires it', () => {
    const result = planDigikalaTransfer({
      sourceSnapshot: snapshot,
      targetVendorId: 'target-1',
      rules: { variantTheme: 'sized', sizeGuide: { required: true, fields: [{ id: '9' }] } } as any,
    });
    expect(result.state).toBe('needs_input');
    expect(result.issues.some((issue) => issue.field === 'size_guide')).toBe(true);
  });

  it('does not invent stock or active state when the source omits them', () => {
    const [row] = sourceSnapshotVariantsToTransferRows({
      ...snapshot,
      variants: [{ product_variant_id: 101, supplier_code: '001-1', price_sale: 1_000 }],
    });

    expect(row).not.toHaveProperty('stock');
    expect(row).not.toHaveProperty('active');
  });

  it('requires every destination size-guide field, not only a non-empty array', () => {
    const result = planDigikalaTransfer({
      sourceSnapshot: {
        ...snapshot,
        variants: [
          {
            product_variant_id: 101,
            supplier_code: '001-1',
            price: 1,
            stock: 1,
            size_id: 502,
            size_guide: [{ id: 'foot_length', value: 26 }],
          },
        ],
      },
      targetVendorId: 'target-1',
      rules: {
        variantTheme: 'sized',
        sizeGuide: {
          required: true,
          fields: [
            { id: 'foot_length', required: true },
            { id: 'foot_width', required: true },
          ],
        },
      } as any,
    });

    expect(result.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'size_guide' })]),
    );
  });

  it('does not treat arbitrary theme values as a valid destination identity', () => {
    const result = planDigikalaTransfer({
      sourceSnapshot: {
        ...snapshot,
        variants: [
          {
            product_variant_id: 101,
            supplier_code: '001-1',
            price: 1,
            stock: 1,
            theme_values: [{ label: 'source-only-value' }],
          },
        ],
      },
      targetVendorId: 'target-1',
      rules: { variantTheme: 'sized', sizeGuide: { required: false, fields: [] } } as any,
    });

    expect(result.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'size' })]),
    );
  });
});
