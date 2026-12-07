import { describe, expect, it } from 'vitest';
import { buildProductOfferFieldUpdates } from '@/views/admin/catalog/products/product-offer-field-updates';

describe('buildProductOfferFieldUpdates', () => {
  it('maps offer values to stable form paths and clears missing dates', () => {
    expect(
      buildProductOfferFieldUpdates([
        {
          offer: {
            amount: 120,
            label: 'ویژه',
            startsAt: new Date('2026-03-21T00:00:00+03:30'),
            endsAt: null,
          },
        } as any,
      ]),
    ).toEqual([
      { field: 'variants.0.offerEnabled', value: true, shouldValidate: true },
      { field: 'variants.0.offerAmount', value: 120, shouldValidate: true },
      { field: 'variants.0.offerLabel', value: 'ویژه' },
      { field: 'variants.0.offerStartsAt', value: '2026-03-21T00:00', shouldValidate: true },
      { field: 'variants.0.offerEndsAt', value: '', shouldValidate: true },
    ]);
  });

  it('disables an empty offer', () => {
    expect(buildProductOfferFieldUpdates([{ offer: undefined } as any])[0]).toEqual({
      field: 'variants.0.offerEnabled',
      value: false,
      shouldValidate: true,
    });
  });
});
