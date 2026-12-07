import { describe, expect, it } from 'vitest';
import {
  applyBulkSizeGuideOverrides,
  bulkSizeGuideKey,
  bulkVariantKey,
  mergeDigikalaEnrichedVariants,
} from '@/services/digikala/bulk-transfer-size-guide';

describe('bulk Digikala size guide editing', () => {
  it('fills empty guides and preserves manual measurements across product types', () => {
    const result = mergeDigikalaEnrichedVariants(
      [
        { id: 1, size_guide: [] },
        { id: 2, size_guide: [{ id: 'waist', value: 84 }] },
      ],
      [
        { id: 1, size_guide: [{ id: 'belt_length', value: 105 }] },
        {
          id: 2,
          size_guide: [
            { id: 'waist', value: 90 },
            { id: 'length', value: 100 },
          ],
        },
      ],
    );
    expect(result[0].size_guide).toEqual([{ id: 'belt_length', value: 105 }]);
    expect(result[1].size_guide).toEqual([
      { id: 'waist', value: 84 },
      { id: 'length', value: 100 },
    ]);
  });
  const fields = [{ id: 'foot_length', title: 'طول کف پا', required: true }];

  it('applies an override only to the matching variant', () => {
    const variants = [
      { product_variant_id: 1, supplier_code: 'A' },
      { product_variant_id: 2, supplier_code: 'B' },
    ];
    const result = applyBulkSizeGuideOverrides(
      variants as Array<Record<string, unknown>>,
      { A: { foot_length: '۲۵٫۵' } },
      fields,
    );
    expect(result[0]?.size_guide).toEqual([{ id: 'foot_length', value: 25.5 }]);
    expect(result[1]?.size_guide).toBeUndefined();
  });

  it('keeps product and destination keys independent', () => {
    expect(bulkSizeGuideKey(10, 'vendor-a')).not.toBe(bulkSizeGuideKey(11, 'vendor-a'));
    expect(bulkSizeGuideKey(10, 'vendor-a')).not.toBe(bulkSizeGuideKey(10, 'vendor-b'));
    expect(bulkVariantKey({ supplier_code: 'SKU-1', product_variant_id: 1 })).toBe('SKU-1');
  });

  it('preserves manually entered guide values after enrichment refresh', () => {
    const local = [
      {
        product_variant_id: 90133148,
        supplier_code: '001-2845215',
        size_guide: [{ id: 'foot_length', value: 26.5 }],
      },
    ];
    const enriched = [
      {
        product_variant_id: 90133148,
        supplier_code: '001-2845215',
        size_guide: [],
        color_id: 2,
        size_id: 100091,
      },
    ];
    expect(mergeDigikalaEnrichedVariants(local, enriched)[0]).toMatchObject({
      size_guide: [{ id: 'foot_length', value: 26.5 }],
      color_id: 2,
      size_id: 100091,
    });
  });

  it('keeps local rows when enrichment does not contain a matching identity', () => {
    const local = [{ product_variant_id: 1, supplier_code: 'A' }];
    expect(
      mergeDigikalaEnrichedVariants(local, [
        { product_variant_id: 2, supplier_code: 'B', size_guide: [] },
      ]),
    ).toEqual(local);
  });
});
