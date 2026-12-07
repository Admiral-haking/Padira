import { describe, expect, it } from 'vitest';

import {
  mergeDigikalaTransferVariantOverride,
  normalizeDigikalaTransferVariants,
} from '@/services/digikala/transfer-payload';
import { mergeDigikalaEnrichedVariants } from '@/services/digikala/bulk-transfer-size-guide';

describe('Digikala transfer payload normalization', () => {
  it('canonicalizes enrichment aliases so preflight and submit see the same guide', () => {
    const [row] = normalizeDigikalaTransferVariants([
      {
        product_variant_id: 90321126,
        supplier_code: '001-2845226',
        sizeGuide: [{ id: '9', value: '26' }],
      },
    ]);

    expect(row.size_guide).toEqual([{ id: '9', value: '26' }]);
  });

  it('does not overwrite an explicit canonical guide with an alias', () => {
    const [row] = normalizeDigikalaTransferVariants([
      {
        product_variant_id: 1,
        size_guide: [{ id: '9', value: '26.5' }],
        sizes: [{ id: '9', value: '25' }],
      },
    ]);

    expect(row.size_guide).toEqual([{ id: '9', value: '26.5' }]);
  });

  it('does not let an empty form guide erase the source guide', () => {
    expect(
      mergeDigikalaTransferVariantOverride(
        { product_variant_id: 1, size_guide: [{ id: 'foot_length', value: 26 }] },
        { product_variant_id: 1, size_guide: undefined, sizeGuide: [] },
      ),
    ).toMatchObject({ size_guide: [{ id: 'foot_length', value: 26 }] });
  });

  it('canonicalizes sizeGuide aliases at the submit boundary', () => {
    const [row] = normalizeDigikalaTransferVariants([
      { product_variant_id: 42, sizeGuide: [{ id: 'foot_length', value: '26.5' }] },
    ]);

    expect(row.size_guide).toEqual([{ id: 'foot_length', value: '26.5' }]);
  });

  it('does not let an empty browser size_guide erase source sizes', () => {
    const [row] = normalizeDigikalaTransferVariants([
      {
        product_variant_id: 42,
        size_guide: [],
        sizes: [{ id: 'foot_length', value: '26.5' }],
      },
    ]);

    expect(row.size_guide).toEqual([{ id: 'foot_length', value: '26.5' }]);
  });

  it('keeps the canonical guide when the source row is empty and the selected row uses sizeGuide', () => {
    const [source] = normalizeDigikalaTransferVariants([
      { product_variant_id: 42, size_guide: [] },
    ]);
    const [selected] = normalizeDigikalaTransferVariants([
      { product_variant_id: 42, sizeGuide: [{ id: 'foot_length', value: 26.5 }] },
    ]);

    expect(mergeDigikalaTransferVariantOverride(source, selected).size_guide).toEqual([
      { id: 'foot_length', value: 26.5 },
    ]);
  });

  it('keeps enriched guide values when the selected browser row has an empty placeholder', () => {
    const [row] = mergeDigikalaEnrichedVariants(
      [
        {
          product_variant_id: 90321126,
          supplier_code: '001-2845226',
          size_guide: [],
        },
      ],
      [
        {
          product_variant_id: 90321126,
          supplier_code: '001-2845226',
          size_guide: [{ id: '9', value: 26 }],
        },
      ],
    );

    expect(row.size_guide).toEqual([{ id: '9', value: 26 }]);
  });
});
