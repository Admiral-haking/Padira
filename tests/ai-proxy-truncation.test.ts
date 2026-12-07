import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const axiosRequest = vi.fn<any[], any>();
const findOneAndUpdate = vi.fn<any[], any>(() => ({ exec: async () => undefined }));

vi.mock('@/utils/axios-request', () => ({
  axiosRequest: (...args: any[]) => axiosRequest(...args),
}));
vi.mock('@/lib/mongoose', () => ({ connectMongoose: async () => undefined }));
vi.mock('@/business/model-access/ai/AiResponseCache', () => ({
  AiResponseCacheModel: {
    findOne: () => ({ lean: () => ({ exec: async () => null }) }),
    updateOne: () => ({ exec: async () => undefined }),
    findOneAndUpdate: (...args: any[]) => findOneAndUpdate(...args),
  },
}));

function reply(content: string, finishReason: 'stop' | 'length') {
  return {
    ok: true,
    status: 200,
    headers: new Headers(),
    json: async () => ({
      choices: [{ message: { content }, finish_reason: finishReason }],
      usage: { prompt_tokens: 100, completion_tokens: 50 },
    }),
  };
}

const body = { messages: [{ role: 'user', content: 'hi' }] };

describe('chat completion truncation handling', () => {
  beforeEach(() => {
    process.env.DEEPSEEK_API_KEY = 'test-key';
    axiosRequest.mockReset();
    findOneAndUpdate.mockClear();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it('retries once with a doubled budget when the reply is cut off', async () => {
    const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
    axiosRequest
      .mockResolvedValueOnce(reply('{"a":', 'length'))
      .mockResolvedValueOnce(reply('{"a":1}', 'stop'));

    const { data } = await chatCompletionWithRetry(body, { provider: 'deepseek', maxTokens: 500 });

    expect(axiosRequest).toHaveBeenCalledTimes(2);
    expect(JSON.parse(axiosRequest.mock.calls[0][1].body).max_tokens).toBe(500);
    expect(JSON.parse(axiosRequest.mock.calls[1][1].body).max_tokens).toBe(1000);
    expect(data.choices[0].message.content).toBe('{"a":1}');
  });

  it('throws a truncation error instead of returning a fragment, without re-billing retries', async () => {
    const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
    axiosRequest.mockResolvedValue(reply('{"a":', 'length'));

    await expect(
      chatCompletionWithRetry(body, { provider: 'deepseek', maxTokens: 16384 }),
    ).rejects.toThrow(/cut off/i);
    // already at the ceiling: no escalation, and truncation is not a transient error
    expect(axiosRequest).toHaveBeenCalledTimes(1);
  });

  it('never caches a truncated reply', async () => {
    const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
    axiosRequest.mockResolvedValue(reply('{"a":', 'length'));

    await chatCompletionWithRetry(body, {
      provider: 'deepseek',
      maxTokens: 16384,
      cacheKey: 'k',
      cacheTask: 'test',
      cacheTtlSeconds: 60,
    }).catch(() => undefined);

    expect(findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('caches a complete reply', async () => {
    const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
    axiosRequest.mockResolvedValue(reply('{"a":1}', 'stop'));

    await chatCompletionWithRetry(body, {
      provider: 'deepseek',
      cacheKey: 'k',
      cacheTask: 'test',
      cacheTtlSeconds: 60,
    });

    expect(findOneAndUpdate).toHaveBeenCalledTimes(1);
  });

  it('uses DeepSeek V4 non-thinking mode by default and lets a caller opt back in', async () => {
    const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
    axiosRequest.mockResolvedValue(reply('{"a":1}', 'stop'));

    await chatCompletionWithRetry(body, { provider: 'deepseek' });
    expect(JSON.parse(axiosRequest.mock.calls[0][1].body).thinking).toEqual({ type: 'disabled' });

    await chatCompletionWithRetry(body, { provider: 'deepseek', reasoning: true });
    expect(JSON.parse(axiosRequest.mock.calls[1][1].body).thinking).toBeUndefined();
  });

  it('never sends reasoning_effort to OpenAI, which rejects it', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
    axiosRequest.mockResolvedValue(reply('{"a":1}', 'stop'));

    await chatCompletionWithRetry(body, { provider: 'openai' });
    expect(JSON.parse(axiosRequest.mock.calls[0][1].body).reasoning_effort).toBeUndefined();
  });

  it('uses the dedicated gateway key header for Codex', async () => {
    process.env.AI_CODEX_GATEWAY_URL = 'http://worker.test/v1/ai';
    process.env.AI_CODEX_GATEWAY_API_KEY = 'gateway-test-key';
    const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
    axiosRequest.mockResolvedValue(reply('{"ok":true}', 'stop'));

    await chatCompletionWithRetry(body, { provider: 'codex' });

    const options = axiosRequest.mock.calls[0][1];
    expect(options.timeoutMs).toBeGreaterThan(30_000);
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(options.headers['x-api-key']).toBe('gateway-test-key');
    expect(options.headers.Authorization).toBeUndefined();
    expect(axiosRequest.mock.calls[0][0]).toBe('http://worker.test/v1/ai/chat/completions');
  });

  it('does not call Codex when a DeepSeek-only task runs out of credit', async () => {
    const previous = process.env.AI_PROVIDER_FALLBACK;
    process.env.AI_PROVIDER_FALLBACK = 'codex';
    try {
      const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
      axiosRequest.mockResolvedValue({
        ok: false,
        status: 402,
        text: async () => 'credit exhausted',
      });
      await expect(
        chatCompletionWithRetry(body, {
          provider: 'deepseek',
          allowFallback: false,
          retries: 0,
        }),
      ).rejects.toMatchObject({ status: 402 });
      expect(axiosRequest).toHaveBeenCalledTimes(1);
      expect(axiosRequest.mock.calls[0][0]).toBe('https://api.deepseek.com/chat/completions');
    } finally {
      if (previous === undefined) delete process.env.AI_PROVIDER_FALLBACK;
      else process.env.AI_PROVIDER_FALLBACK = previous;
    }
  });

  it('does not replay a failed Codex generation automatically', async () => {
    process.env.AI_CODEX_GATEWAY_URL = 'http://worker.test/v1/ai';
    process.env.AI_CODEX_GATEWAY_API_KEY = 'gateway-test-key';
    const { chatCompletionWithRetry } = await import('@/utils/ai-proxy');
    axiosRequest.mockResolvedValue({ ok: false, status: 504, text: async () => 'timeout' });
    await expect(
      chatCompletionWithRetry(body, { provider: 'codex', retries: 3 }),
    ).rejects.toMatchObject({ status: 504 });
    expect(axiosRequest).toHaveBeenCalledTimes(1);
  });
});
