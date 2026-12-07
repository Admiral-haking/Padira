import { describe, expect, it } from 'vitest';

import { collectVariantMutations } from '@/services/observability/variant-change-log';

describe('variant inventory audit snapshot', () => {
  it('records base and reservation changes even when sellable quantity is unchanged', () => {
    const id = '507f1f77bcf86cd799439011';
    const before = {
      _id: '507f1f77bcf86cd799439012',
      title: 'محصول',
      variants: [
        {
          _id: id,
          sku: 'SKU-1',
          inventory: {
            baseQuantity: 5,
            quantity: 0,
            reservations: { digikala: 5 },
          },
        },
      ],
    };
    const after = {
      ...before,
      variants: [
        {
          ...before.variants[0],
          inventory: {
            baseQuantity: 6,
            quantity: 0,
            reservations: { digikala: 6 },
          },
        },
      ],
    };

    const mutations = collectVariantMutations(before, after);

    expect(mutations).toHaveLength(1);
    expect(mutations[0]).toMatchObject({
      action: 'update',
      variantId: id,
      before: { baseQuantity: 5, reservationDigikala: 5 },
      after: { baseQuantity: 6, reservationDigikala: 6 },
    });
  });
});
