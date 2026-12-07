import { createHmac, timingSafeEqual } from 'node:crypto';
export { LOGIN_CODE_LENGTH, LOGIN_CODE_PATTERN } from './login-code-constants';

function getLoginCodeSecret(): string {
  const secret = process.env.OTP_HASH_SECRET?.trim() || process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('OTP_HASH_SECRET or JWT_SECRET must be configured');
  }
  return secret;
}

/** Store only a keyed digest; the SMS code must never be persisted in plaintext. */
export function hashLoginCode(phone: string, code: string): string {
  return createHmac('sha256', getLoginCodeSecret()).update(`${phone}:${code}`).digest('hex');
}

export function verifyLoginCode(phone: string, code: string, digest: string): boolean {
  const expected = Buffer.from(hashLoginCode(phone, code), 'utf8');
  const actual = Buffer.from(digest, 'utf8');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
