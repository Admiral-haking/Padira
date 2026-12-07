import { describe, expect, it, vi } from 'vitest';
import {
  fetchDigikalaPublicProduct,
  isRetryableDigikalaResponse,
} from '@/services/digikala/public-product-fetch';

const response = (status: number) =>
  new Response(JSON.stringify({ data: { product: { id: 42 } } }), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('Digikala public product fetch', () => {
  it('retries transient upstream failures and succeeds without duplicating non-transient errors', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(response(504))
      .mockResolvedValueOnce(response(200));

    const result = await fetchDigikalaPublicProduct('42', {
      request,
      sleep: vi.fn().mockResolvedValue(undefined),
    });

    expect(result.status).toBe(200);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenNthCalledWith(
      1,
      'https://api.digikala.com/v2/product/42/',
      expect.objectContaining({ timeoutMs: expect.any(Number) }),
    );
  });

  it('returns the final transient response after the bounded retry budget', async () => {
    const request = vi.fn().mockResolvedValue(response(429));

    const result = await fetchDigikalaPublicProduct('42', {
      request,
      sleep: vi.fn().mockResolvedValue(undefined),
    });

    expect(result.status).toBe(429);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does not retry validation or not-found responses', async () => {
    const request = vi.fn().mockResolvedValue(response(404));

    const result = await fetchDigikalaPublicProduct('42', {
      request,
      sleep: vi.fn().mockResolvedValue(undefined),
    });

    expect(result.status).toBe(404);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('classifies only transient HTTP responses for retry', () => {
    expect(isRetryableDigikalaResponse(408)).toBe(true);
    expect(isRetryableDigikalaResponse(429)).toBe(true);
    expect(isRetryableDigikalaResponse(500)).toBe(true);
    expect(isRetryableDigikalaResponse(504)).toBe(true);
    expect(isRetryableDigikalaResponse(400)).toBe(false);
    expect(isRetryableDigikalaResponse(404)).toBe(false);
  });
});
