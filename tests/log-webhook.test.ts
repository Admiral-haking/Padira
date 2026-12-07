import { afterEach, describe, expect, it, vi } from 'vitest';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/utils/axios-request', () => ({ axiosRequest: request }));

import { notifyAdminLogWebhook } from '@/observability/log-webhook';

describe('admin log outbound webhook', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.ADMIN_LOG_WEBHOOK_URL;
    delete process.env.ADMIN_LOG_WEBHOOK_SECRET;
  });

  it('does nothing when the integration is not configured', async () => {
    await notifyAdminLogWebhook('error', { message: 'x' });
    expect(request).not.toHaveBeenCalled();
  });

  it('redacts secrets and signs the payload', async () => {
    process.env.ADMIN_LOG_WEBHOOK_URL = 'https://logs.example.test/hook';
    process.env.ADMIN_LOG_WEBHOOK_SECRET = 'test-secret';
    request.mockResolvedValue(new Response('ok'));

    await notifyAdminLogWebhook('audit', { token: 'do-not-send', nested: { value: 2 } });

    expect(request).toHaveBeenCalledOnce();
    const [, init] = request.mock.calls[0];
    const body = JSON.parse(String(init?.body));
    expect(body.data.token).toBe('[REDACTED]');
    expect(init?.headers).toMatchObject({
      'x-admin-log-event': 'audit',
      'x-admin-log-signature': expect.stringMatching(/^sha256=/),
    });
  });
});
