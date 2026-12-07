import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SeoEntity } from '@/services/seo/seoAudit';

const findOne = vi.fn<any[], any>();
const chatCompletionWithRetry = vi.fn<any[], any>();

vi.mock('@/lib/mongoose', () => ({ connectMongoose: async () => undefined }));
vi.mock('@/services/settings/settingsKey', () => ({ getSiteSettingsKey: () => 'site' }));
vi.mock('@/models/settings/SiteConfig', () => ({
  SiteConfigModel: { findOne: (...a: any[]) => findOne(...a) },
}));
vi.mock('@/utils/ai-proxy', () => ({
  chatCompletionWithRetry: (...a: any[]) => chatCompletionWithRetry(...a),
}));

function siteValues(values: Record<string, unknown>) {
  findOne.mockReturnValue({ select: () => ({ lean: async () => ({ values }) }) });
}

const entity = {
  id: 'e1',
  type: 'product' as const,
  slug: 'x',
  title: 'کفش',
  content: '',
  categories: [],
  current: null,
} as unknown as SeoEntity;

describe('SEO AI master switch', () => {
  beforeEach(() => {
    findOne.mockReset();
    chatCompletionWithRetry.mockReset();
    delete process.env.SEO_AI_ENABLED;
  });

  afterEach(() => {
    vi.resetModules();
  });

  it('is off by default, so the engine never reaches the provider', async () => {
    siteValues({});
    const { generateMeta } = await import('@/services/seo/seoLlm');

    await expect(generateMeta({ entity, keywords: [] })).rejects.toThrow(/خاموش است/);
    expect(chatCompletionWithRetry).not.toHaveBeenCalled();
  });

  it('stays off when the env var is set to anything but true', async () => {
    process.env.SEO_AI_ENABLED = 'false';
    siteValues({});
    const { isSeoAiEnabled } = await import('@/services/seo/seoSettings');
    expect(isSeoAiEnabled({})).toBe(false);
  });

  it('the panel setting wins over the env var in both directions', async () => {
    const { isSeoAiEnabled } = await import('@/services/seo/seoSettings');

    process.env.SEO_AI_ENABLED = 'true';
    expect(isSeoAiEnabled({ seoAiEnabled: false })).toBe(false);

    delete process.env.SEO_AI_ENABLED;
    expect(isSeoAiEnabled({ seoAiEnabled: true })).toBe(true);
  });

  it('calls the provider once switched on', async () => {
    siteValues({ seoAiEnabled: true });
    chatCompletionWithRetry.mockResolvedValue({
      data: {
        choices: [
          {
            message: { content: '{"title":"عنوان تست","description":"توضیح","keywords":["a"]}' },
          },
        ],
      },
    });
    const { generateMeta } = await import('@/services/seo/seoLlm');

    const result = await generateMeta({ entity, keywords: [] });
    expect(chatCompletionWithRetry).toHaveBeenCalledTimes(1);
    expect(result.title).toBe('عنوان تست');
  });
});
