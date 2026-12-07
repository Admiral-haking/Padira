import { beforeEach, describe, expect, it, vi } from 'vitest';

const { axiosRequest } = vi.hoisted(() => ({ axiosRequest: vi.fn() }));

vi.mock('@/utils/axios-request', () => ({ axiosRequest }));

import { getBajetPayClient } from '@/services/payments/bajetpayAdapter';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('BajetPay adapter', () => {
  beforeEach(() => axiosRequest.mockReset());

  it('authenticates once, creates an order in rials, and verifies it', async () => {
    axiosRequest
      .mockResolvedValueOnce(jsonResponse(200, { success: true, result: { token: 'token-1' } }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          result: { referenceId: 'ref-1', referUrl: 'https://pay.example/ref-1' },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          result: { referenceId: 'ref-1', status: 'completed' },
        }),
      );

    const client = getBajetPayClient({
      baseUrl: 'https://pay.example/api',
      terminalId: 'terminal-test',
      username: 'user-test',
      password: 'password-test',
    });

    await expect(
      client.createOrder({
        orderId: 'invoice-1',
        amountRial: 123_450,
        returnUrl: 'https://shop.example/callback',
        mobile: '+989123456789',
      }),
    ).resolves.toMatchObject({ referenceId: 'ref-1' });
    await expect(client.verify('ref-1')).resolves.toMatchObject({ ok: true, code: 100 });

    expect(axiosRequest).toHaveBeenCalledTimes(3);
    const orderOptions = axiosRequest.mock.calls[1][1];
    expect(orderOptions.headers.Authorization).toBe('Bearer token-1');
    expect(JSON.parse(orderOptions.body)).toMatchObject({
      orderId: 'invoice-1',
      amount: 123_450,
      returnUrl: 'https://shop.example/callback',
      mobile: '+989123456789',
    });
  });
});
