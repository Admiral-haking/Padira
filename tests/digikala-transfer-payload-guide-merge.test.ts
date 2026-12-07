import { describe, expect, it } from 'vitest';

import { mergeDigikalaTransferVariantOverride } from '@/services/digikala/transfer-payload';

describe('Digikala transfer guide merge', () => {
  it('preserves source guide values and overlays non-empty form values', () => {
    const result = mergeDigikalaTransferVariantOverride(
      { product_variant_id: 1, size_guide: [{ id: 'foot_length', value: 26 }] },
      { product_variant_id: 1, size_guide: [{ id: 'foot_length', value: '26.5' }] },
    );
    expect(result.size_guide).toEqual([{ id: 'foot_length', value: '26.5' }]);
  });

  it('does not let an empty guide placeholder erase the source', () => {
    const result = mergeDigikalaTransferVariantOverride(
      { size_guide: [{ id: 'foot_length', value: 26 }] },
      { size_guide: [] },
    );
    expect(result.size_guide).toEqual([{ id: 'foot_length', value: 26 }]);
  });
});
