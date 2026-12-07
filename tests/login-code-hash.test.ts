import { afterEach, describe, expect, it } from 'vitest';
import { hashLoginCode, verifyLoginCode } from '@/auth/login-code';

describe('login code persistence', () => {
  afterEach(() => {
    Reflect.deleteProperty(process.env, 'OTP_HASH_SECRET');
    Reflect.deleteProperty(process.env, 'JWT_SECRET');
  });

  it('hashes codes and verifies only the matching phone/code pair', () => {
    process.env.OTP_HASH_SECRET = 'test-only-secret';
    const digest = hashLoginCode('09354395264', '1234');

    expect(digest).not.toContain('1234');
    expect(digest).toHaveLength(64);
    expect(verifyLoginCode('09354395264', '1234', digest)).toBe(true);
    expect(verifyLoginCode('09354395264', '1235', digest)).toBe(false);
    expect(verifyLoginCode('09120000000', '1234', digest)).toBe(false);
  });

  it('fails closed when no runtime secret is configured', () => {
    expect(() => hashLoginCode('09354395264', '1234')).toThrow(
      'OTP_HASH_SECRET or JWT_SECRET must be configured',
    );
  });
});
