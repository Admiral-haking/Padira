import { describe, expect, it } from 'vitest';

import { prepareVariantPatchPayload } from '@/views/admin/catalog/variants/variant-patch-policy';

describe('variant patch policy', () => {
  it('turns an unchanged quantity into a stock resync without mutating input', () => {
    const input = { quantity: '2', price: 100 };
    const prepared = prepareVariantPatchPayload(input, 2);

    expect(prepared.quantityChanged).toBe(false);
    expect(prepared.payload).toEqual({ price: 100, syncStock: true });
    expect(input).toEqual({ quantity: '2', price: 100 });
  });

  it('rejects quantities above the enabled Holoo limit', () => {
    const prepared = prepareVariantPatchPayload({ quantity: 6 }, 2, 5);

    expect(prepared.quantityChanged).toBe(true);
    expect(prepared.error).toContain('۵');
    expect(prepared.payload).toEqual({ quantity: 6 });
  });
});
