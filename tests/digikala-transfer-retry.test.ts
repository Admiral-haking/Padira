import { describe, expect, it } from 'vitest';
import { isRetryableTransferError } from '@/views/admin/digikala/components/transfer-retry';

describe('Digikala transfer retry classification', () => {
  it.each([
    'timeout of 30000ms exceeded',
    'AbortError: This operation was aborted',
    'read ECONNRESET',
    'network connection failed',
  ])('retries transient transport error: %s', (message) => {
    expect(isRetryableTransferError(message)).toBe(true);
  });

  it('does not retry a validation error', () => {
    expect(isRetryableTransferError('Validation failed: invalid size guide')).toBe(false);
  });

  it.each([
    'HTTP 400: already exists',
    'این تنوع قبلاً ساخته شده است',
    'HTTP 401 Unauthorized',
    'HTTP 403 Forbidden',
    'HTTP 422: invalid payload',
    'readback mismatch: expected 2 observed 1',
  ])('does not retry a definitive or actionable transfer error: %s', (message) => {
    expect(isRetryableTransferError(message)).toBe(false);
  });

  it('classifies an Error object by its message and remains safe for nullish values', () => {
    expect(isRetryableTransferError(new Error('socket timed out'))).toBe(true);
    expect(isRetryableTransferError(null)).toBe(false);
    expect(isRetryableTransferError(undefined)).toBe(false);
    expect(isRetryableTransferError({ code: 'ECONNRESET' })).toBe(true);
  });

  it('is case-insensitive and refuses a validation error even when it mentions network', () => {
    expect(isRetryableTransferError('TIMED OUT while contacting seller')).toBe(true);
    expect(isRetryableTransferError('not-network-related validation failure')).toBe(false);
    expect(isRetryableTransferError('permission denied')).toBe(false);
  });

  it.each([{ code: 'EAI_AGAIN' }, { status: 429 }, { statusCode: 504 }])(
    'retries transient upstream response: %o',
    (value) => {
      expect(isRetryableTransferError(value)).toBe(true);
    },
  );
});
