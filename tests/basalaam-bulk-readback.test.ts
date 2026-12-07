import { describe, expect, it } from 'vitest';

describe('Basalam bulk read-back', () => {
  it('reads only the requested variation primary price in rial', async () => {
    const { extractBasalamPrimaryPrice } = await import('@/services/basalaam/bulkRepublish');

    expect(
      extractBasalamPrimaryPrice(
        {
          id: 101,
          primary_price: 599_500_000,
          variants: [{ id: 202, price: 515_400_000, primary_price: 799_500_000 }],
        },
        202,
      ),
    ).toBe(799_500_000);
  });

  it('does not accept a product-level price when the variation is missing', async () => {
    const { extractBasalamPrimaryPrice } = await import('@/services/basalaam/bulkRepublish');

    expect(
      extractBasalamPrimaryPrice({ id: 101, primary_price: 599_500_000 }, 202),
    ).toBeUndefined();
  });
});
