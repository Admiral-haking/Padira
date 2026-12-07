import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { LOGIN_CODE_LENGTH, LOGIN_CODE_PATTERN } from '@/auth/login-code';
import { verifyCodeSchema } from '@/lib/schemas';

const root = process.cwd();

describe('login verification code', () => {
  it('uses a 4 digit login code across validation helpers', () => {
    expect(LOGIN_CODE_LENGTH).toBe(4);
    expect(LOGIN_CODE_PATTERN.test('1234')).toBe(true);
    expect(LOGIN_CODE_PATTERN.test('123456')).toBe(false);
  });

  it('validates only 4 digit login codes in the auth API schema', () => {
    expect(verifyCodeSchema.safeParse({ phone: '+989123456789', code: '1234' }).success).toBe(true);
    expect(verifyCodeSchema.safeParse({ phone: '+989123456789', code: '123456' }).success).toBe(
      false,
    );
  });

  it('canonicalizes Iranian local phone input before request and verify persistence', () => {
    expect(verifyCodeSchema.parse({ phone: '09354395264', code: '1234' }).phone).toBe(
      '+989354395264',
    );
  });

  it('keeps the request-code route tied to the shared code length', async () => {
    const source = await readFile(
      path.join(root, 'src/app/api/auth/request-code/route.ts'),
      'utf8',
    );
    expect(source).toContain("customAlphabet('0123456789', LOGIN_CODE_LENGTH)");
    expect(source).not.toContain("customAlphabet('0123456789', 6)");
    expect(source).toContain('ارسال کد تأیید موقتاً ممکن نیست؛ دوباره تلاش کنید');
    expect(source).not.toContain('const message = err instanceof Error ? err.message');
  });

  it('keeps SMS autofill enabled in both login surfaces', async () => {
    const dialog = await readFile(path.join(root, 'src/auth/login-dialog-content.tsx'), 'utf8');
    const authController = await readFile(
      path.join(root, 'src/app/(public)/auth/AuthPageClient.auth-page-client-controller.ts'),
      'utf8',
    );
    const hook = await readFile(path.join(root, 'src/auth/use-sms-otp-autofill.ts'), 'utf8');

    expect(dialog).toContain('useSmsOtpAutofill');
    expect(authController).toContain('useSmsOtpAutofill');
    expect(hook).toContain("otp: { transport: ['sms'] }");
    expect(hook).toContain('LOGIN_CODE_PATTERN.test(code)');
  });

  it('passes Web OTP compatible values to login SMS templates', async () => {
    const source = await readFile(path.join(root, 'src/lib/sms.ts'), 'utf8');

    expect(source).toContain('webOtp: origin ? `@${origin} #${code}` : code');
    expect(source).toContain('origin');
  });
});
