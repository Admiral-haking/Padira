import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/models/settings/serviceInfo', () => ({
  default: { deleteOne: vi.fn(), find: vi.fn() },
}));
vi.mock('@/services/settings/servicesService', () => ({
  getServiceInfo: vi.fn(),
  setServiceInfo: vi.fn(),
}));

import { holooRetryPolicy, shouldRetryHolooDocument } from '@/services/holoo/sync-failure-note';

afterEach(() => {
  delete process.env.HOLOO_MAX_SYNC_ATTEMPTS;
  delete process.env.HOLOO_RETRY_BACKOFF_MINUTES;
});

const note = (attempts: number, at = 1_000) => ({
  attempts,
  at,
  message: 'خطای سرویس هلو',
});

describe('Holoo retry policy', () => {
  it('uses bounded defaults and clamps invalid environment values', () => {
    expect(holooRetryPolicy()).toEqual({ maxAttempts: 8, backoffMinutes: 15 });

    process.env.HOLOO_MAX_SYNC_ATTEMPTS = '99999';
    process.env.HOLOO_RETRY_BACKOFF_MINUTES = '-10';
    expect(holooRetryPolicy()).toEqual({ maxAttempts: 1000, backoffMinutes: 15 });

    process.env.HOLOO_MAX_SYNC_ATTEMPTS = 'not-a-number';
    process.env.HOLOO_RETRY_BACKOFF_MINUTES = '99999';
    expect(holooRetryPolicy()).toEqual({ maxAttempts: 8, backoffMinutes: 1440 });
  });

  it('retries a document without a failure note immediately', () => {
    expect(shouldRetryHolooDocument(undefined, 0)).toEqual({ retry: true });
  });

  it('defers a document during exponential backoff and exposes its due time', () => {
    const policy = { maxAttempts: 8, backoffMinutes: 15 };
    const result = shouldRetryHolooDocument(note(2, 1_000), 1_000 + 29 * 60_000, policy);

    expect(result.retry).toBe(false);
    expect(result.reason).toBe('backoff');
    expect(result.nextAttemptAt).toBe(1_000 + 30 * 60_000);
  });

  it('allows retry at the exact backoff boundary', () => {
    const policy = { maxAttempts: 8, backoffMinutes: 15 };
    expect(shouldRetryHolooDocument(note(1, 1_000), 1_000 + 15 * 60_000, policy)).toEqual({
      retry: true,
    });
  });

  it('defers exhausted documents instead of marking them successful', () => {
    expect(
      shouldRetryHolooDocument(note(8), 999_999, { maxAttempts: 8, backoffMinutes: 0 }),
    ).toEqual({ retry: false, reason: 'exhausted' });
  });

  it('supports unlimited attempts and disabled backoff explicitly', () => {
    expect(shouldRetryHolooDocument(note(10), 0, { maxAttempts: 0, backoffMinutes: 0 })).toEqual({
      retry: true,
    });
  });

  it('does not treat a malformed attempt count as exhausted', () => {
    expect(
      shouldRetryHolooDocument({ ...note(Number.NaN) }, 0, {
        maxAttempts: 8,
        backoffMinutes: 0,
      }),
    ).toEqual({ retry: true });
  });
});
