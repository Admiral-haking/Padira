import { describe, expect, it } from 'vitest';
import { buildSnappPayDetailModel } from '@/views/admin/orders/snapp-pay-detail-model';

function invoice(paymentMethodData: Record<string, unknown>) {
  return {
    paymentMethod: 'snapppay',
    paymentMethodData,
    grandTotal: 125_000,
    subtotal: 100_000,
    discountTotal: 5_000,
    shippingTotal: 20_000,
    lines: [{ quantity: 2, requestedQty: 2 }],
  } as never;
}

describe('SnappPay invoice detail model', () => {
  it('reconstructs legacy rial requests as toman payloads', () => {
    const model = buildSnappPayDetailModel(
      invoice({
        status: 'paid',
        request: {
          providerTransactionId: 'provider-1',
          externalSourceAmount: 30_000,
          discountAmount: 5_000,
          cartList: [
            {
              cartId: 'cart-1',
              shippingAmount: 20_000,
              taxAmount: 10_000,
              cartItems: [
                { id: 7, name: 'کالا', count: 2, amount: 1_000_000, category: 'general' },
                { id: 8, name: 'مالیات', count: 1, amount: 10_000 },
              ],
            },
          ],
        },
      }),
    );

    expect(model.paymentTransactionId).toBe('provider-1');
    expect(model.canMutateSnappPay).toBe(true);
    expect(model.defaultExternalSourceAmountToman).toBe(3_000);
    expect(model.snappPayInitialPayload?.cartList[0].cartItems).toEqual([
      expect.objectContaining({ id: 7, amountToman: 100_000 }),
    ]);
  });

  it('prefers the latest toman update over the original request', () => {
    const model = buildSnappPayDetailModel(
      invoice({
        status: 'paid',
        request: { cartList: [{ cartId: 1, cartItems: [{ id: 1, name: 'قدیمی', amount: 999 }] }] },
        updateRequest: {
          externalSourceAmountToman: 4_000,
          discountAmountToman: 500,
          cartList: [
            {
              cartId: 2,
              cartItems: [{ id: 2, name: 'جدید', amountToman: 80_000, count: 1 }],
            },
          ],
        },
      }),
    );

    expect(model.defaultCartId).toBe(2);
    expect(model.defaultExternalSourceAmountToman).toBe(4_000);
    expect(model.snappPayInitialPayload?.discountAmountToman).toBe(500);
    expect(model.snappPayInitialPayload?.cartList[0].cartItems[0]).toMatchObject({
      id: 2,
      amountToman: 80_000,
    });
  });
});
