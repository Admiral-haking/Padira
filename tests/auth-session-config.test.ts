import { afterEach, describe, expect, it } from 'vitest';
import { getAuthSessionTtlSeconds } from '@/lib/session-config';

describe('auth session TTL configuration', () => {
  const original = process.env.JWT_TTL_SECONDS;

  afterEach(() => {
    if (original === undefined) delete process.env.JWT_TTL_SECONDS;
    else process.env.JWT_TTL_SECONDS = original;
  });

  it('uses the configured safe TTL in seconds', () => {
    process.env.JWT_TTL_SECONDS = '360000';

    expect(getAuthSessionTtlSeconds()).toBe(360000);
  });

  it('does not create sessions that expire almost immediately after a bad runtime override', () => {
    process.env.JWT_TTL_SECONDS = '36';

    expect(getAuthSessionTtlSeconds()).toBe(3600);
  });

  it('falls back for malformed or unsafe values', () => {
    for (const value of ['', 'abc', '0', '-10', '1.5']) {
      process.env.JWT_TTL_SECONDS = value;
      expect(getAuthSessionTtlSeconds()).toBe(3600);
    }
  });
});
