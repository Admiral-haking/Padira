import { describe, expect, it } from 'vitest';
import {
  isSealedEnvSecret,
  openEnvSecret,
  sealEnvSecret,
} from '@/services/settings/env-secret-vault';

describe('site config secret editor', () => {
  it('seals and opens a secret without storing plaintext', async () => {
    process.env.SITE_CONFIG_ENCRYPTION_KEY = 'test-key-that-is-long-enough-for-a-secret';
    const value = 'sip-password-with-special-characters=!';
    const sealed = await sealEnvSecret(value);
    expect(isSealedEnvSecret(sealed)).toBe(true);
    expect(sealed).not.toContain(value);
    await expect(openEnvSecret(sealed)).resolves.toBe(value);
  });

  it('uses a fresh nonce for each replacement', async () => {
    process.env.SITE_CONFIG_ENCRYPTION_KEY = 'test-key-that-is-long-enough-for-a-secret';
    const first = await sealEnvSecret('same-value');
    const second = await sealEnvSecret('same-value');
    expect(first).not.toBe(second);
  });
});
