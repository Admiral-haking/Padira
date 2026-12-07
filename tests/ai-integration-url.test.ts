import { describe, expect, it, afterEach } from 'vitest';

const original = process.env.AI_INTEGRATION_BASE_URL;

afterEach(() => {
  process.env.AI_INTEGRATION_BASE_URL = original;
});

describe('AI integration URL', () => {
  it('uses the runtime base URL and normalizes slashes', async () => {
    process.env.AI_INTEGRATION_BASE_URL = 'http://127.0.0.1:3005/';
    const { aiIntegrationUrl } = await import('@/lib/ai-integration-url');
    expect(aiIntegrationUrl('/health')).toBe('http://127.0.0.1:3005/api/integrations/ai/v1/health');
  });
});
