import { afterEach, describe, expect, it, vi } from 'vitest';

const original = {
  phone: process.env.DEVELOPER_PHONE,
  password: process.env.DEVELOPER_ACCESS_PASSWORD,
  token: process.env.DEVELOPER_ACCESS_TOKEN,
};

afterEach(() => {
  process.env.DEVELOPER_PHONE = original.phone;
  process.env.DEVELOPER_ACCESS_PASSWORD = original.password;
  process.env.DEVELOPER_ACCESS_TOKEN = original.token;
  vi.resetModules();
});

describe('developer access runtime contract', () => {
  it('normalizes Iranian phone variants without hardcoding a privileged number', async () => {
    process.env.DEVELOPER_PHONE = '09121234567';
    process.env.DEVELOPER_ACCESS_PASSWORD = 'test-password';
    process.env.DEVELOPER_ACCESS_TOKEN = 'runtime-token';
    const { isDeveloperPhone } = await import('@/lib/developer-access');

    expect(isDeveloperPhone('09121234567')).toBe(true);
    expect(isDeveloperPhone('+989121234567')).toBe(true);
    expect(isDeveloperPhone('۰۹۱۲۱۲۳۴۵۶۷')).toBe(true);
    expect(isDeveloperPhone('٠٩١٢١٢٣٤٥٦٧')).toBe(true);
    expect(isDeveloperPhone('09120000000')).toBe(false);
  });

  it('accepts the configured production developer phone through runtime configuration', async () => {
    process.env.DEVELOPER_PHONE = '09354395264';
    process.env.DEVELOPER_ACCESS_PASSWORD = 'test-password';
    process.env.DEVELOPER_ACCESS_TOKEN = 'runtime-token';
    const { isDeveloperPhone } = await import('@/lib/developer-access');

    expect(isDeveloperPhone('09354395264')).toBe(true);
    expect(isDeveloperPhone('+989354395264')).toBe(true);
    expect(isDeveloperPhone('09350000000')).toBe(false);
  });

  it('fails closed when either privileged secret is missing', async () => {
    process.env.DEVELOPER_PHONE = '09121234567';
    process.env.DEVELOPER_ACCESS_PASSWORD = '';
    process.env.DEVELOPER_ACCESS_TOKEN = 'runtime-token';
    const { isDeveloperPasswordConfigured } = await import('@/lib/developer-access');

    expect(isDeveloperPasswordConfigured()).toBe(false);
  });

  it('compares privileged secrets safely and rejects different lengths', async () => {
    const { safeDeveloperSecretEqual } = await import('@/lib/developer-access');
    expect(safeDeveloperSecretEqual('runtime-token', 'runtime-token')).toBe(true);
    expect(safeDeveloperSecretEqual('runtime-token', 'runtime-tokeN')).toBe(false);
    expect(safeDeveloperSecretEqual('short', 'runtime-token')).toBe(false);
  });
});
