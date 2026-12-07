import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import {
  buildCallbackUrl,
  ensureAppBaseUrl,
  normalizeCallbackPath,
} from '@/services/payments/paymentCalc';
import { verifyQuerySchema } from '@/services/payments/paymentSchemas';
import {
  buildSnappPayAmounts,
  buildSnappPayCartList,
  normalizeSnappPayMobileNumber,
} from '@/services/payments/snappPayCalc';
import {
  buildSnappPayUpdatePayloadFromInvoice,
  prepareSnappPayUpdatePayload,
} from '@/services/payments/snapppay-update-payload';

describe('payment callback helpers', () => {
  it('normalizes callback paths and appends verify identifiers', () => {
    const invoiceId = new Types.ObjectId();
    const transactionId = new Types.ObjectId();

    const url = buildCallbackUrl(
      'https://shop.example.com/',
      normalizeCallbackPath('payments/verify'),
      invoiceId,
      transactionId,
    );

    expect(url).toBe(
      `https://shop.example.com/payments/verify?invoiceId=${invoiceId.toString()}&tx=${transactionId.toString()}`,
    );
  });

  it('requires APP_BASE_URL before payment creation', () => {
    expect(() => ensureAppBaseUrl(undefined)).toThrow('APP_BASE_URL is not configured');
  });

  it('accepts only valid verify callbacks', () => {
    const parsed = verifyQuerySchema.safeParse({
      Authority: 'A0000000000000000000000000000000001',
      Status: 'OK',
      invoiceId: new Types.ObjectId().toString(),
      tx: new Types.ObjectId().toString(),
    });

    expect(parsed.success).toBe(true);
    expect(verifyQuerySchema.safeParse({ Authority: '', Status: 'BAD' }).success).toBe(false);
  });
});

describe('SnappPay helpers', () => {
  it('normalizes Iranian mobile numbers to SnappPay format', () => {
    expect(normalizeSnappPayMobileNumber('09123456789')).toBe('+989123456789');
    expect(normalizeSnappPayMobileNumber('989123456789')).toBe('+989123456789');
    expect(normalizeSnappPayMobileNumber('+989123456789')).toBe('+989123456789');
  });

  const certificationInvoice = {
    subtotal: 300_000,
    shippingTotal: 20_000,
    discountTotal: 150_000,
    grandTotal: 170_000,
    lines: [
      { title: 'Product A', qty: 2, lineTotal: 200_000 },
      { title: 'Offer Product B', qty: 1, lineTotal: 100_000 },
    ],
  } as any;

  it('sends real per-unit prices and carries the order discount at the top level', () => {
    const amounts = buildSnappPayAmounts(certificationInvoice);

    // Items keep their genuine cart value (no discount baked in); the order
    // discount lives in discountAmount so amount = total - discount = grandTotal.
    expect(amounts).toMatchObject({
      cartItemsTotalRial: 3_000_000,
      shippingAmountRial: 200_000,
      totalAmountRial: 3_200_000,
      discountAmountRial: 1_500_000,
      amountRial: 1_700_000,
    });
  });

  it('builds cart items with per-unit rial amount and safe count', () => {
    const carts = buildSnappPayCartList({
      subtotal: 200_000,
      shippingTotal: 0,
      discountTotal: 0,
      lines: [
        { title: 'Product A', qty: 2, lineTotal: 100_000 },
        { title: 'Product B', qty: 0, lineTotal: 50_000 },
      ],
    } as any);

    expect(carts[0].cartItems).toEqual([
      expect.objectContaining({ id: 1, name: 'Product A', count: 2, amount: 500_000 }),
      expect.objectContaining({ id: 2, name: 'Product B', count: 1, amount: 500_000 }),
    ]);
  });

  it('reports shipping/tax as included and sends only real products as cartItems', () => {
    const [cart] = buildSnappPayCartList(certificationInvoice);

    expect(cart).toMatchObject({
      totalAmount: 3_200_000,
      shippingAmount: 200_000,
      taxAmount: 0,
      isShipmentIncluded: true,
      isTaxIncluded: true,
    });
    expect(cart.cartItems).toHaveLength(2);
    expect(cart.cartItems.map((item) => item.name)).toEqual(['Product A', 'Offer Product B']);
  });

  it('supports the required two-step reduction using the previous successful payload', () => {
    const initial = buildSnappPayUpdatePayloadFromInvoice(certificationInvoice);
    // Items carry their real per-unit price; the order discount is scaled to the
    // remaining gross when an item is reduced (exactly what the dialog does), so
    // per-unit prices match the token and every reduction stays valid.
    expect(initial.request.cartList[0].cartItems.map((item) => item.amountToman)).toEqual([
      100_000, 100_000,
    ]);
    expect(initial.request.discountAmountToman).toBe(150_000);

    const firstInput = structuredClone(initial.request);
    // Reduce Product A 2 -> 1: gross 300,000 -> 200,000, discount scales 150,000 -> 100,000.
    firstInput.cartList[0].cartItems[0].count = 1;
    firstInput.discountAmountToman = 100_000;

    const first = prepareSnappPayUpdatePayload(firstInput);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.payload.amountRial).toBe(1_200_000);
    expect(first.payload.cartList[0].cartItems.map((item) => item.count)).toEqual([1, 1]);
    // Per-unit amount stays at the genuine cart price (rial).
    expect(first.payload.cartList[0].cartItems.map((item) => item.amount)).toEqual([
      1_000_000, 1_000_000,
    ]);
    expect(first.payload.cartList[0].isShipmentIncluded).toBe(true);
    expect(first.payload.cartList[0].isTaxIncluded).toBe(true);

    const secondInput = structuredClone(first.payload.request);
    // Remove Product B: gross 200,000 -> 100,000, discount scales 100,000 -> 50,000.
    secondInput.cartList[0].cartItems.splice(1, 1);
    secondInput.discountAmountToman = 50_000;
    const second = prepareSnappPayUpdatePayload(secondInput);

    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.payload.amountRial).toBe(700_000);
    expect(second.payload.cartList[0].cartItems).toHaveLength(1);
    expect(second.payload.cartList[0].cartItems[0]).toMatchObject({
      name: 'Product A',
      count: 1,
      amount: 1_000_000,
    });
  });
});
