import { describe, expect, it } from 'vitest';

import {
  classifyDigikalaFailure,
  redactDigikalaPayload,
  assertDigikalaSandboxUrl,
} from '@/services/digikala/contract';

describe('Digikala contract helpers', () => {
  it.each([
    [429, 'rate_limit'],
    [401, 'authorization'],
    [403, 'authorization'],
    [422, 'validation'],
    [502, 'upstream'],
    [503, 'upstream'],
    [504, 'timeout'],
  ] as const)('classifies HTTP %s without changing transport status', (status, category) => {
    expect(classifyDigikalaFailure(status)).toEqual({
      httpStatus: status,
      failureCategory: category,
    });
  });

  it('redacts credentials from diagnostic payloads', () => {
    expect(
      redactDigikalaPayload({
        Authorization: 'Bearer secret',
        access_token: 'token',
        nested: { cookie: 'private', safe: 'value' },
      }),
    ).toEqual({
      Authorization: '[REDACTED]',
      access_token: '[REDACTED]',
      nested: { cookie: '[REDACTED]', safe: 'value' },
    });
  });

  it('accepts local sandbox URLs and rejects the production seller host', () => {
    expect(assertDigikalaSandboxUrl('http://127.0.0.1:8000')).toBe('http://127.0.0.1:8000');
    expect(() => assertDigikalaSandboxUrl('https://seller.digikala.com')).toThrow(
      'DIGIKALA_SANDBOX_URL must not target production',
    );
  });
});
