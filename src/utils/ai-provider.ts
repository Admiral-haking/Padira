/**
 * Central AI provider switch.
 *
 * A single env var, AI_PROVIDER ("openai" | "deepseek"), selects which LLM backs
 * the OpenAI-compatible /chat/completions flows (product AI, Digikala→site
 * extraction). DeepSeek's API is OpenAI-compatible, so the same request body
 * works against either — we only swap base URL, key and default model.
 *
 * Default is "deepseek" — all text AI runs on DeepSeek; OpenAI is reserved for
 * image generation only. If DeepSeek is unreachable from the host, set
 * AI_PROVIDER=openai (or the panel setting) to fall back.
 */
export type AiProvider = 'openai' | 'deepseek' | 'ollama' | 'codex' | 'auto';
export type ConcreteAiProvider = Exclude<AiProvider, 'auto'>;

export interface AiProviderConfig {
  provider: AiProvider;
  /** Base URL WITHOUT the trailing /chat/completions. */
  baseUrl: string;
  apiKey: string;
  /** Default chat model when the caller doesn't force one. */
  chatModel: string;
}

/**
 * Read the configured provider (env), tolerant of casing/whitespace.
 * Default is "deepseek": all text/chat AI (product text, Digikala→site
 * extraction, blog, assistant) runs on DeepSeek. OpenAI is used ONLY for image
 * generation (gpt-image-1-mini), which lives outside this switch.
 */
export function getAiProvider(override?: string): AiProvider {
  const raw = String(override ?? process.env.AI_PROVIDER ?? 'deepseek')
    .trim()
    .toLowerCase();
  if (raw === 'openai') return 'openai';
  if (raw === 'ollama') return 'ollama';
  if (raw === 'codex') return 'codex';
  if (raw === 'auto') return 'auto';
  return 'deepseek';
}

/**
 * Automatic Codex fallback is an emergency switch, not a normal routing mode.
 * Keeping it off by default prevents a transient DeepSeek failure from turning
 * every scheduled/import request into a metered Codex request. Direct
 * `provider: 'codex'` calls (including the Codex MCP surface) are unaffected.
 */
export function isCodexAutomaticFallbackEnabled(): boolean {
  return (
    String(process.env.AI_CODEX_AUTO_FALLBACK ?? '')
      .trim()
      .toLowerCase() === 'true'
  );
}

/**
 * Return the ordered providers for one completion. `auto` is DeepSeek-only by
 * default; Codex is only reached after an availability/credit/network failure
 * when the separate emergency switch is explicitly enabled.
 */
export function getAiProviderOrder(override?: string): ConcreteAiProvider[] {
  const selected = getAiProvider(override);
  if (selected === 'auto')
    return isCodexAutomaticFallbackEnabled() ? ['deepseek', 'codex'] : ['deepseek'];
  if (
    selected === 'deepseek' &&
    String(process.env.AI_PROVIDER_FALLBACK).toLowerCase() === 'codex' &&
    isCodexAutomaticFallbackEnabled()
  ) {
    return ['deepseek', 'codex'];
  }
  return [selected];
}

export function isAiFallbackEligible(error: unknown): boolean {
  const value = error as { status?: number; code?: string; name?: string; message?: string };
  const code = String(value?.code ?? '').toLowerCase();
  if (/(validation|readback|mapping|photo|reference.?price|business.?auth)/.test(code))
    return false;
  if (
    value?.status === 400 ||
    value?.status === 403 ||
    value?.status === 409 ||
    value?.status === 422
  )
    return false;
  if (
    value?.status === 401 ||
    value?.status === 402 ||
    value?.status === 408 ||
    value?.status === 429
  )
    return true;
  if (typeof value?.status === 'number' && value.status >= 500) return true;
  return /abort|cancel|timeout|network|dns|credit|quota|unavailable|connection/i.test(
    `${value?.name ?? ''} ${value?.message ?? ''}`,
  );
}

/**
 * Resolve the full provider config. `override` lets a specific call force a
 * provider regardless of the global env (e.g. a per-request choice).
 */
export function resolveAiProvider(override?: string): AiProviderConfig {
  const selected = getAiProvider(override);
  const provider: ConcreteAiProvider = selected === 'auto' ? 'deepseek' : selected;
  if (provider === 'ollama') {
    // Self-hosted, OpenAI-compatible. No metered cost, so the flows that only need
    // competent text (admin assistants, popup copy, blog drafts) can run here.
    // The key is a placeholder: Ollama ignores Authorization but the proxy insists
    // a provider be configured before it will send anything.
    return {
      provider,
      baseUrl: `${(process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '')}/v1`,
      apiKey: 'ollama',
      chatModel: process.env.OLLAMA_CHAT_MODEL || 'qwen2.5:7b-instruct',
    };
  }
  if (provider === 'deepseek') {
    return {
      provider,
      baseUrl: 'https://api.deepseek.com',
      apiKey: process.env.DEEPSEEK_API_KEY || process.env.LLM_API_KEY || '',
      // `deepseek-flash` is the current inexpensive V4.1 Flash model name.
      chatModel: process.env.DEEPSEEK_CHAT_MODEL || 'deepseek-flash',
    };
  }
  if (provider === 'codex') {
    return {
      provider,
      baseUrl: (process.env.AI_CODEX_GATEWAY_URL || '').replace(/\/+$/, ''),
      apiKey: process.env.AI_CODEX_GATEWAY_API_KEY || '',
      // An authenticated Codex CLI session chooses the model available to its
      // account. API-only names such as gpt-5-codex are rejected for ChatGPT
      // auth, so an explicit model is optional here.
      chatModel: process.env.CODEX_CHAT_MODEL || '',
    };
  }
  return {
    provider,
    baseUrl: 'https://api.openai.com/v1',
    apiKey: process.env.OPENAI_API_KEY || '',
    // Default OpenAI text model is gpt-3.5-turbo (cost-effective for text);
    // override with OPENAI_CHAT_MODEL if a stronger model is needed.
    chatModel: process.env.OPENAI_CHAT_MODEL || 'gpt-3.5-turbo',
  };
}

/**
 * Resolve the provider honouring (in order): an explicit per-request override,
 * the in-panel setting saved in the site config (values.aiProvider), then the
 * AI_PROVIDER env var, then the "openai" default. The DB setting wins over env
 * so the admin's panel choice actually takes effect.
 */
export async function getAiProviderAsync(override?: string): Promise<AiProvider> {
  if (
    override === 'openai' ||
    override === 'deepseek' ||
    override === 'ollama' ||
    override === 'codex' ||
    override === 'auto'
  )
    return override;
  try {
    const { getSiteConfig } = await import('@/services/settings/settingsService');
    const values = ((await getSiteConfig())?.values ?? {}) as Record<string, unknown>;
    const v = values.aiProvider;
    if (v === 'openai' || v === 'deepseek' || v === 'ollama' || v === 'codex' || v === 'auto')
      return v;
  } catch {
    /* fall through to env/default */
  }
  return getAiProvider();
}
