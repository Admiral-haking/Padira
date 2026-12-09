import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const { loadSiteInfo } = vi.hoisted(() => ({
  loadSiteInfo: vi.fn(),
}));

vi.mock('@/lib/cache', () => ({ loadSiteInfo }));

import { resolveStoreName } from '@/services/settings/storeName';

describe('Padira branding fallback', () => {
  it('replaces the legacy generic site-name placeholder with Padira', async () => {
    loadSiteInfo.mockResolvedValue({ appName: 'برند شما' });

    await expect(resolveStoreName()).resolves.toBe('پادیرا');
  });

  it('uses the Padira icon when no uploaded site logo exists', () => {
    const source = readFileSync('src/components/logo/index.tsx', 'utf8');

    expect(source).toContain("'/padira-icon.svg'");
    expect(source).not.toContain('logoGradientPrimary');
  });
});
