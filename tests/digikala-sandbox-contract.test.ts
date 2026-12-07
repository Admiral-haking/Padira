import { describe, expect, it } from 'vitest';
import { assertDigikalaSandboxUrl } from '@/services/digikala/contract';

const configuredSandboxUrl = process.env.DIGIKALA_SANDBOX_URL?.trim();
const sandboxUrl = configuredSandboxUrl
  ? assertDigikalaSandboxUrl(configuredSandboxUrl)
  : undefined;

async function request(path: string, responseCode?: number) {
  const response = await fetch(`${sandboxUrl}${path}`, {
    headers: {
      Accept: 'application/json',
      ...(responseCode ? { 'x-response-code': String(responseCode) } : {}),
    },
  });
  return {
    status: response.status,
    body: await response.json().catch(() => null),
  };
}

describe.skipIf(!sandboxUrl)('Digikala seller sandbox contract', () => {
  it('exposes the seller service health contract', async () => {
    const result = await request('/api/v3', 200);
    expect(result.status).toBe(200);
    expect(result.body).toBeTruthy();
  });

  it.each([200, 400, 401, 403, 404, 429])(
    'returns the requested documented response mode: %s',
    async (responseCode) => {
      const result = await request('/api/v3/variants?page=1&size=1', responseCode);
      expect(result.status).toBe(responseCode);
      expect(result.body).toBeTruthy();
    },
  );
});
