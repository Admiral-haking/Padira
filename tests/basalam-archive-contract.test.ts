import { describe, expect, it } from 'vitest';

import {
  BSL_ARCHIVE_STATUS,
  buildBasalamArchivePlan,
  extractBasalamProductStatus,
} from '@/services/basalaam/archive';

describe('Basalam archive contract', () => {
  it('deduplicates selected variants into product-level archive targets', () => {
    const plan = buildBasalamArchivePlan([
      { bslProductId: 10, bslVariantId: 100, displayName: 'کالا', barcode: 'A' },
      { bslProductId: 10, bslVariantId: 101, displayName: 'کالا', barcode: 'B' },
      { bslProductId: 11, bslVariantId: null, displayName: 'کالای دوم', barcode: 'C' },
    ]);

    expect(plan).toEqual([
      { bslProductId: 10, displayName: 'کالا', barcode: 'A', variantCount: 2 },
      { bslProductId: 11, displayName: 'کالای دوم', barcode: 'C', variantCount: 1 },
    ]);
  });

  it('recognizes the official unpublished status from nested Basalam responses', () => {
    expect(extractBasalamProductStatus({ status: { value: BSL_ARCHIVE_STATUS } })).toBe(
      BSL_ARCHIVE_STATUS,
    );
    expect(extractBasalamProductStatus({ product: { status: { id: BSL_ARCHIVE_STATUS } } })).toBe(
      BSL_ARCHIVE_STATUS,
    );
  });

  it('does not mistake a product id for its status during read-back', () => {
    expect(extractBasalamProductStatus({ id: 12345, product: { id: 67890 } })).toBeUndefined();
    expect(
      extractBasalamProductStatus({
        id: 12345,
        product: { status: { id: BSL_ARCHIVE_STATUS } },
      }),
    ).toBe(BSL_ARCHIVE_STATUS);
  });
});
