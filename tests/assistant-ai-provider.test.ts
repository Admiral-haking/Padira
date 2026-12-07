import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const findOne = vi.fn<any[], any>();

vi.mock('@/lib/mongoose', () => ({ connectMongoose: async () => undefined }));
vi.mock('@/services/settings/settingsKey', () => ({ getSiteSettingsKey: () => 'site' }));
vi.mock('@/models/settings/SiteConfig', () => ({
  SiteConfigModel: { findOne: (...a: any[]) => findOne(...a) },
}));

function siteValues(values: Record<string, unknown>) {
  findOne.mockReturnValue({ select: () => ({ lean: async () => ({ values }) }) });
}

describe('assistant AI provider switch', () => {
  beforeEach(() => {
    findOne.mockReset();
    delete process.env.ASSISTANT_AI_PROVIDER;
  });

  afterEach(() => {
    vi.resetModules();
  });

  it('is off unless something selects a backend', async () => {
    const { resolveAssistantAiProvider } = await import('@/services/ai/assistantProvider');
    expect(resolveAssistantAiProvider({})).toBe('off');
    expect(resolveAssistantAiProvider(undefined)).toBe('off');
  });

  it('accepts the four known backends and rejects anything else', async () => {
    const { resolveAssistantAiProvider } = await import('@/services/ai/assistantProvider');
    for (const value of ['off', 'ollama', 'deepseek', 'openai']) {
      expect(resolveAssistantAiProvider({ assistantAiProvider: value })).toBe(value);
    }
    expect(resolveAssistantAiProvider({ assistantAiProvider: 'gemini' })).toBe('off');
  });

  it('lets the panel setting override the env var', async () => {
    process.env.ASSISTANT_AI_PROVIDER = 'openai';
    const { resolveAssistantAiProvider } = await import('@/services/ai/assistantProvider');
    expect(resolveAssistantAiProvider({ assistantAiProvider: 'ollama' })).toBe('ollama');
    expect(resolveAssistantAiProvider({})).toBe('openai');
  });

  it('falls back to off when the config read fails, never to a paid backend', async () => {
    findOne.mockImplementation(() => {
      throw new Error('mongo down');
    });
    const { loadAssistantAiProvider } = await import('@/services/ai/assistantProvider');
    expect(await loadAssistantAiProvider()).toBe('off');
  });

  it('reports web search as unavailable when the backend cannot browse', async () => {
    siteValues({ assistantAiProvider: 'ollama' });
    const { intelligentWebSearch } = await import('@/services/seo/webSearch');

    const result = await intelligentWebSearch('ترند کفش');
    expect(result.ok).toBe(false);
    expect(result.error).toBe('web_search_unavailable_on_ollama');
    // Nothing was fabricated in place of real research.
    expect(result.answer).toBe('');
    expect(result.sources).toEqual([]);
  });

  it('reports web search as disabled when the group is off', async () => {
    siteValues({});
    const { intelligentWebSearch } = await import('@/services/seo/webSearch');
    expect((await intelligentWebSearch('ترند کفش')).error).toBe('assistant_ai_disabled');
  });
});

describe('ollama as a chat provider', () => {
  afterEach(() => {
    vi.resetModules();
    delete process.env.OLLAMA_BASE_URL;
    delete process.env.OLLAMA_CHAT_MODEL;
  });

  it('resolves to the local OpenAI-compatible endpoint', async () => {
    process.env.OLLAMA_BASE_URL = 'http://10.0.0.5:11434/';
    process.env.OLLAMA_CHAT_MODEL = 'qwen2.5:7b-instruct';
    const { resolveAiProvider } = await import('@/utils/ai-provider');

    const cfg = resolveAiProvider('ollama');
    expect(cfg.provider).toBe('ollama');
    // trailing slash trimmed, /v1 appended
    expect(cfg.baseUrl).toBe('http://10.0.0.5:11434/v1');
    expect(cfg.chatModel).toBe('qwen2.5:7b-instruct');
    // a non-empty key is required by the proxy even though Ollama ignores it
    expect(cfg.apiKey).toBeTruthy();
  });

  it('defaults to localhost when nothing is configured', async () => {
    const { resolveAiProvider } = await import('@/utils/ai-provider');
    expect(resolveAiProvider('ollama').baseUrl).toBe('http://127.0.0.1:11434/v1');
  });
});
