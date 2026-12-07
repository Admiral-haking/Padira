import { describe, expect, it } from 'vitest';
import { normalizeBajetPayCallbackStatus } from '@/services/payments/bajetpayCallback';

describe('BajetPay callback status', () => {
  it('treats the provider false status as a cancellation before verification', () => {
    expect(normalizeBajetPayCallbackStatus(false)).toBe('canceled');
    expect(normalizeBajetPayCallbackStatus('false')).toBe('canceled');
    expect(normalizeBajetPayCallbackStatus('cancelled')).toBe('canceled');
  });

  it('does not turn a missing or unknown status into a cancellation', () => {
    expect(normalizeBajetPayCallbackStatus(undefined)).toBe('unknown');
    expect(normalizeBajetPayCallbackStatus('')).toBe('unknown');
    expect(normalizeBajetPayCallbackStatus('processing')).toBe('unknown');
  });

  it('keeps successful statuses eligible for the normal verify flow', () => {
    expect(normalizeBajetPayCallbackStatus(true)).toBe('success');
    expect(normalizeBajetPayCallbackStatus('true')).toBe('success');
    expect(normalizeBajetPayCallbackStatus('SUCCESS')).toBe('success');
  });
});
