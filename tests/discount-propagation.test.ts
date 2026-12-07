import { describe, expect, it, vi } from 'vitest';
import { applyDiscountWithRetry } from '@/services/catalog/discount-propagation';

describe('discount propagation retry', () => {
  it('retries with exponential backoff and reports the applied attempt', async () => {
    const operation = vi.fn().mockRejectedValueOnce(new Error('temporary')).mockResolvedValue('ok');
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(
      applyDiscountWithRetry(operation, { retries: 2, baseDelayMs: 10, sleep }),
    ).resolves.toMatchObject({
      status: 'applied',
      value: 'ok',
      attempts: 2,
    });
    expect(sleep).toHaveBeenCalledWith(10);
  });

  it('surfaces the final failure after the retry budget', async () => {
    const error = new Error('permanent');
    const operation = vi.fn().mockRejectedValue(error);
    const result = await applyDiscountWithRetry(operation, {
      retries: 2,
      baseDelayMs: 0,
      sleep: vi.fn(),
    });

    expect(result.status).toBe('failed');
    expect(result.error).toBe(error);
    expect(result.attempts).toBe(3);
  });
});
