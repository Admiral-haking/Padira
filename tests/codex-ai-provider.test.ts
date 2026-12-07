import { afterEach, describe, expect, it } from 'vitest';

import { getAiProviderOrder, isAiFallbackEligible, resolveAiProvider } from '@/utils/ai-provider';

const original = {
  provider: process.env.AI_PROVIDER,
  fallback: process.env.AI_PROVIDER_FALLBACK,
  autoFallback: process.env.AI_CODEX_AUTO_FALLBACK,
};

afterEach(() => {
  if (original.provider === undefined) delete process.env.AI_PROVIDER;
  else process.env.AI_PROVIDER = original.provider;
  if (original.fallback === undefined) delete process.env.AI_PROVIDER_FALLBACK;
  else process.env.AI_PROVIDER_FALLBACK = original.fallback;
  if (original.autoFallback === undefined) delete process.env.AI_CODEX_AUTO_FALLBACK;
  else process.env.AI_CODEX_AUTO_FALLBACK = original.autoFallback;
});

describe('Codex provider fallback policy', () => {
  it('keeps automatic provider selection on DeepSeek by default', () => {
    process.env.AI_PROVIDER = 'auto';
    delete process.env.AI_CODEX_AUTO_FALLBACK;
    expect(getAiProviderOrder()).toEqual(['deepseek']);
  });

  it('requires a separate explicit switch before automatic Codex fallback', () => {
    process.env.AI_PROVIDER_FALLBACK = 'codex';
    delete process.env.AI_CODEX_AUTO_FALLBACK;
    expect(getAiProviderOrder('deepseek')).toEqual(['deepseek']);

    process.env.AI_CODEX_AUTO_FALLBACK = 'true';
    expect(getAiProviderOrder('deepseek')).toEqual(['deepseek', 'codex']);
  });

  it('requires the same switch for auto mode', () => {
    process.env.AI_PROVIDER = 'auto';
    process.env.AI_CODEX_AUTO_FALLBACK = 'true';
    expect(getAiProviderOrder()).toEqual(['deepseek', 'codex']);
  });

  it('does not fallback validation or read-back failures', () => {
    expect(isAiFallbackEligible({ status: 402 })).toBe(true);
    expect(isAiFallbackEligible({ status: 503 })).toBe(true);
    expect(isAiFallbackEligible({ status: 400, code: 'validation_failed' })).toBe(false);
    expect(isAiFallbackEligible({ status: 409, code: 'readback_mismatch' })).toBe(false);
  });

  it('does not force an API-only model for Codex ChatGPT authentication', () => {
    expect(resolveAiProvider('codex').chatModel).toBe('');
  });
});
