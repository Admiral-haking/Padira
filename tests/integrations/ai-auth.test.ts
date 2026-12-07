import { afterEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { requireAiIntegration } from '@/integrations/ai/auth';

const originalKey = process.env.AI_INTEGRATION_API_KEY;
const originalScopes = process.env.AI_INTEGRATION_SCOPES;
const originalLimit = process.env.AI_INTEGRATION_RATE_LIMIT_PER_MINUTE;
const originalEnabled = process.env.AI_INTEGRATION_ENABLED;
afterEach(() => {
  process.env.AI_INTEGRATION_API_KEY = originalKey;
  process.env.AI_INTEGRATION_SCOPES = originalScopes;
  process.env.AI_INTEGRATION_RATE_LIMIT_PER_MINUTE = originalLimit;
  process.env.AI_INTEGRATION_ENABLED = originalEnabled;
});

describe('AI integration machine authentication', () => {
  it('rejects missing and incorrect credentials', () => {
    process.env.AI_INTEGRATION_API_KEY = 'a'.repeat(32);
    process.env.AI_INTEGRATION_SCOPES = 'integration:manifest';
    expect(
      requireAiIntegration(
        new NextRequest('http://localhost/api/integrations/ai/v1/manifest'),
        'integration:manifest',
      )?.status,
    ).toBe(401);
    expect(
      requireAiIntegration(
        new NextRequest('http://localhost/api/integrations/ai/v1/manifest', {
          headers: { 'x-integration-api-key': 'b'.repeat(32) },
        }),
        'integration:manifest',
      )?.status,
    ).toBe(401);
  });
  it('enforces configured scopes independently of browser sessions', () => {
    process.env.AI_INTEGRATION_API_KEY = 'a'.repeat(32);
    process.env.AI_INTEGRATION_SCOPES = 'integration:manifest';
    const req = new NextRequest('http://localhost/api/integrations/ai/v1/schema', {
      headers: { 'x-integration-api-key': 'a'.repeat(32), cookie: 'auth_token=irrelevant' },
    });
    expect(requireAiIntegration(req, 'integration:schema')?.status).toBe(403);
  });
  it('returns 429 after the configured request budget', () => {
    process.env.AI_INTEGRATION_API_KEY = 'a'.repeat(32);
    process.env.AI_INTEGRATION_SCOPES = 'integration:manifest';
    process.env.AI_INTEGRATION_RATE_LIMIT_PER_MINUTE = '1';
    const init = { headers: { 'x-integration-api-key': 'a'.repeat(32), 'x-real-ip': '10.0.0.11' } };
    expect(
      requireAiIntegration(
        new NextRequest('http://localhost/api/integrations/ai/v1/manifest', init),
        'integration:manifest',
      ),
    ).toBeNull();
    expect(
      requireAiIntegration(
        new NextRequest('http://localhost/api/integrations/ai/v1/manifest', init),
        'integration:manifest',
      )?.status,
    ).toBe(429);
  });
  it('supports an emergency disable switch', () => {
    process.env.AI_INTEGRATION_ENABLED = 'false';
    process.env.AI_INTEGRATION_API_KEY = 'a'.repeat(32);
    process.env.AI_INTEGRATION_SCOPES = 'integration:manifest';
    expect(
      requireAiIntegration(
        new NextRequest('http://localhost/api/integrations/ai/v1/manifest', {
          headers: { 'x-integration-api-key': 'a'.repeat(32) },
        }),
        'integration:manifest',
      )?.status,
    ).toBe(503);
  });

  it('rejects a key with a different length without throwing', () => {
    process.env.AI_INTEGRATION_API_KEY = 'a'.repeat(32);
    process.env.AI_INTEGRATION_SCOPES = 'integration:manifest';
    expect(() =>
      requireAiIntegration(
        new NextRequest('http://localhost/api/integrations/ai/v1/manifest', {
          headers: { 'x-integration-api-key': 'a' },
        }),
        'integration:manifest',
      ),
    ).not.toThrow();
  });

  it('uses the least-privileged default scopes when scopes are absent', () => {
    process.env.AI_INTEGRATION_API_KEY = 'a'.repeat(32);
    delete process.env.AI_INTEGRATION_SCOPES;
    const req = new NextRequest('http://localhost/api/integrations/ai/v1/manifest', {
      headers: { 'x-integration-api-key': 'a'.repeat(32) },
    });
    expect(requireAiIntegration(req, 'integration:manifest')).toBeNull();
    expect(requireAiIntegration(req, 'integration:catalog')?.status).toBe(403);
  });
});
