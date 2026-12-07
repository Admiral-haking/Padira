import { describe, expect, it } from 'vitest';

import {
  buildSnappStockRetryPayload,
  buildSnappStockMutationProduct,
  resolveSnappStockCompanionPrice,
} from '@/services/snapp/sync-stock';

describe('Snapp stock drift policy', () => {
  it('preserves the live Snapp price when sending stock only', () => {
    expect(
      resolveSnappStockCompanionPrice({
        action: 'stock update',
        livePrice: 51_540_000,
        requestedPrice: 59_950_000,
      }),
    ).toBe(51_540_000);
  });

  it('uses the requested price only for an explicit price operation', () => {
    expect(
      resolveSnappStockCompanionPrice({
        action: 'price update',
        livePrice: 51_540_000,
        requestedPrice: 59_950_000,
      }),
    ).toBe(59_950_000);
  });

  it('does not invent a price when neither provider nor fallback has one', () => {
    expect(
      resolveSnappStockCompanionPrice({
        action: 'stock update',
        requestedPrice: undefined,
        fallbackPrice: 0,
      }),
    ).toBeUndefined();
  });

  it.each([0, 1, 5, 100])(
    'never uses the internal price for a stock-only mutation at stock=%i',
    (stock) => {
      expect(
        buildSnappStockMutationProduct(
          { sku: 'SKU-1', stock, price: 59_950_000, special_price_stock: stock },
          { price: 51_540_000 },
        ),
      ).toEqual({ sku: 'SKU-1', stock, price: 51_540_000 });
    },
  );

  it('blocks a stock-only mutation when the live provider price is unavailable', () => {
    expect(() =>
      buildSnappStockMutationProduct(
        { sku: 'SKU-1', stock: 5, price: 59_950_000, special_price_stock: 5 },
        {},
      ),
    ).toThrow('snapp_stock_update_live_price_missing');
  });

  it('uses the live provider price again when a delayed read-back needs a retry', () => {
    expect(
      buildSnappStockRetryPayload(
        { sku: 'SKU-1', stock: 4, price: 59_950_000, special_price_stock: 4 },
        { price: 51_540_000 },
      ),
    ).toEqual({ sku: 'SKU-1', stock: 4, price: 51_540_000 });
  });
});
