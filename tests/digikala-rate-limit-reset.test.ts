import { describe, expect, it } from 'vitest';
import { parseDgkRateLimitResetMs } from '@/services/digikala/open-api';

describe('Digikala rate-limit reset parsing', () => {
  it('uses Retry-After seconds when present', () => {
    expect(parseDgkRateLimitResetMs({ retryAfter: '7' }, Date.now())).toBe(7000);
  });

  it('uses the documented resetTime when Retry-After is absent', () => {
    const now = Date.parse('2026-05-16T14:32:00.000Z');
    const reset = parseDgkRateLimitResetMs(
      { resetTime: { date: '2026-05-16 14:32:05.000000', timezone: 'UTC' } },
      now,
    );
    expect(reset).toBe(5000);
  });
});
