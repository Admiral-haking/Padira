import { afterEach, describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  getDevLoginFallbackConfig,
  isDevLoginFallbackPhone,
  verifyDevLoginFallbackCode,
} from '@/auth/dev-login-fallback';

const root = process.cwd();
const envKeys = [
  'PADIRA_DEV_LOGIN_FALLBACK',
  'PADIRA_DEV_LOGIN_PHONE',
  'PADIRA_DEV_LOGIN_CODE',
] as const;
const originalEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of envKeys) {
    const value = originalEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('Padira temporary login fallback', () => {
  it('is disabled unless the runtime flag, target phone and code are all configured', () => {
    delete process.env.PADIRA_DEV_LOGIN_FALLBACK;
    process.env.PADIRA_DEV_LOGIN_PHONE = '09354395264';
    process.env.PADIRA_DEV_LOGIN_CODE = '1234';

    expect(getDevLoginFallbackConfig()).toBeNull();
  });

  it('accepts only the configured Padira phone in Iranian input formats', () => {
    process.env.PADIRA_DEV_LOGIN_FALLBACK = 'true';
    process.env.PADIRA_DEV_LOGIN_PHONE = '09354395264';
    process.env.PADIRA_DEV_LOGIN_CODE = '۱۲۳۴';

    expect(getDevLoginFallbackConfig()).toEqual({
      enabled: true,
      phone: '+989354395264',
      code: '1234',
    });
    expect(isDevLoginFallbackPhone('09354395264')).toBe(true);
    expect(isDevLoginFallbackPhone('+989354395264')).toBe(true);
    expect(isDevLoginFallbackPhone('۰۹۳۵۴۳۹۵۲۶۴')).toBe(true);
    expect(isDevLoginFallbackPhone('09120000000')).toBe(false);
  });

  it('fails closed for malformed codes, non-target phones and implicit production setup', () => {
    process.env.PADIRA_DEV_LOGIN_FALLBACK = '1';
    process.env.PADIRA_DEV_LOGIN_PHONE = '09120000000';
    process.env.PADIRA_DEV_LOGIN_CODE = '123456';

    expect(getDevLoginFallbackConfig()).toBeNull();
    expect(verifyDevLoginFallbackCode('09354395264', '1234')).toBe(false);
  });

  it('verifies the configured code without returning it to callers', () => {
    process.env.PADIRA_DEV_LOGIN_FALLBACK = 'on';
    process.env.PADIRA_DEV_LOGIN_PHONE = '09354395264';
    process.env.PADIRA_DEV_LOGIN_CODE = '2468';

    expect(verifyDevLoginFallbackCode('+989354395264', '2468')).toBe(true);
    expect(verifyDevLoginFallbackCode('+989354395264', '2469')).toBe(false);
    expect(verifyDevLoginFallbackCode('+989120000000', '2468')).toBe(false);
  });

  it('keeps the fallback server-side, rate-limited and free of code leakage in responses', async () => {
    const requestRoute = await readFile(
      path.join(root, 'src/app/api/auth/request-code/route.ts'),
      'utf8',
    );
    const verifyRoute = await readFile(
      path.join(root, 'src/app/api/auth/verify-code/route.ts'),
      'utf8',
    );

    expect(requestRoute).toContain("from '@/auth/dev-login-fallback'");
    expect(requestRoute).toContain('REQUEST_COOLDOWN_MS');
    expect(requestRoute).toContain('guardPublicWrite');
    expect(requestRoute).toContain('metadata: { phone, delivery:');
    expect(requestRoute).toContain(
      'return noStoreJson({ ok: true, manualEntry: useDevFallback });',
    );
    expect(requestRoute).not.toContain('fallback.code });');
    expect(verifyRoute).toContain("from '@/auth/dev-login-fallback'");
    expect(verifyRoute).toContain('verifyDevLoginFallbackCode');
    expect(verifyRoute).toContain('verifyLoginCode');
    expect(verifyRoute).toContain('noStoreJson({ ok: true, user: user.toJSON() });');
  });
});
