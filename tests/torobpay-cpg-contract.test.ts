import { beforeEach, describe, expect, it, vi } from 'vitest';

const { axiosRequestMock } = vi.hoisted(() => ({ axiosRequestMock: vi.fn() }));

vi.mock('@/utils/axios-request', () => ({ axiosRequest: axiosRequestMock }));

import { getTorobClient } from '@/services/payments/torobAdapter';
import { buildTorobCartList } from '@/services/payments/payment-resolvers';

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function env(suffix: string) {
  return {
    baseUrl: `https://cpg.example.test/${suffix}`,
    clientId: `client-${suffix}`,
    clientSecret: 'secret',
    username: 'merchant',
    password: 'password',
  };
}

describe('TorobPay CPG v1.3.31 contract', () => {
  beforeEach(() => {
    axiosRequestMock.mockReset();
  });

  it('sends the documented customer/address fields and preserves integer amounts', async () => {
    axiosRequestMock
      .mockResolvedValueOnce(response({ access_token: 'jwt-token' }))
      .mockResolvedValueOnce(
        response({
          successful: true,
          response: {
            paymentToken: 'payment-token',
            paymentPageUrl: 'https://cpg.example.test/pay',
          },
        }),
      );

    const client = getTorobClient(env('request'));
    await client.requestPayment({
      amountRial: 1_250_000,
      returnURL: 'https://shop.example.test/api/payments/torob/callback',
      transactionId: 'transaction-1',
      cartList: [
        {
          cartId: 'cart-1',
          cartItems: [{ id: 'sku-1', count: 1, amount: 1_250_000, commissionType: 0 }],
        },
      ],
      address: 'خیابان نمونه',
      postalCode: '1234567890',
      customerFullName: 'Ali Kheiri',
      city: 'مشهد',
      province: 'خراسان رضوی',
      registrationPhoneNumber: '09120000000',
    });

    const requestBody = JSON.parse(String(axiosRequestMock.mock.calls[1][1].body));
    expect(requestBody).toMatchObject({
      amount: 1_250_000,
      paymentMethodTypeDto: 'ONLINE_CREDIT',
      address: 'خیابان نمونه',
      postalCode: '1234567890',
      customer_full_name: 'Ali Kheiri',
      city: 'مشهد',
      province: 'خراسان رضوی',
      registration_phone_number: '09120000000',
    });
    expect(requestBody.cartList[0].cartItems[0].commissionType).toBe(0);
  });

  it('builds the cart with the documented numeric commission type', () => {
    const cart = buildTorobCartList({
      _id: 'invoice-1',
      grandTotal: 125_000,
      shippingTotal: 0,
      lines: [
        {
          variantId: 'variant-1',
          productId: 'product-1',
          sku: 'sku-1',
          title: 'کالای تست',
          qty: 1,
          lineTotal: 125_000,
        },
      ],
    } as never);

    expect((cart[0].cartItems as Array<Record<string, unknown>>)[0].commissionType).toBe(0);
    expect(cart[0].totalAmount).toBe(1_250_000);
  });

  it('exposes the provider title_message field without renaming it', async () => {
    axiosRequestMock
      .mockResolvedValueOnce(response({ access_token: 'jwt-token' }))
      .mockResolvedValueOnce(
        response({
          successful: true,
          response: {
            eligible: true,
            title_message: 'پرداخت اقساطی با ترب پی',
            description: 'توضیح',
          },
        }),
      );

    const result = await getTorobClient(env('eligibility')).checkEligibility(500_000);

    expect(result).toEqual({
      eligible: true,
      title_message: 'پرداخت اقساطی با ترب پی',
      description: 'توضیح',
    });
    expect(String(axiosRequestMock.mock.calls[1][0])).toContain('amount=500000');
  });

  it('supports status, revert, cancel and update actions on the documented endpoints', async () => {
    axiosRequestMock
      .mockResolvedValueOnce(response({ access_token: 'jwt-token' }))
      .mockResolvedValueOnce(
        response({
          successful: true,
          response: { status: 'SETTLE', amount: 500, transactionId: 't' },
        }),
      )
      .mockResolvedValueOnce(response({ successful: true, response: { transactionId: 'r' } }))
      .mockResolvedValueOnce(response({ successful: true, response: { transactionId: 'c' } }))
      .mockResolvedValueOnce(response({ successful: true, response: { transactionId: 'u' } }));

    const client = getTorobClient(env('lifecycle'));
    await expect(client.getPaymentStatus('payment-token')).resolves.toMatchObject({
      status: 'SETTLE',
      amount: 500,
      transactionId: 't',
    });
    await expect(client.revertPayment('payment-token')).resolves.toMatchObject({
      ok: true,
      transactionId: 'r',
    });
    await expect(client.cancelPayment('payment-token')).resolves.toMatchObject({
      ok: true,
      transactionId: 'c',
    });
    await expect(
      client.updatePayment({
        paymentToken: 'payment-token',
        amountRial: 400,
        returnURL: 'https://shop.example.test/callback',
        transactionId: 'transaction-1',
        cartList: [],
      }),
    ).resolves.toMatchObject({ ok: true, transactionId: 'u' });

    expect(String(axiosRequestMock.mock.calls[1][0])).toContain('/payment/v1/status?paymentToken=');
    expect(axiosRequestMock.mock.calls[2][0]).toContain('/payment/v1/revert');
    expect(axiosRequestMock.mock.calls[3][0]).toContain('/payment/v1/cancel');
    expect(axiosRequestMock.mock.calls[4][0]).toContain('/payment/v1/update');
  });
});
