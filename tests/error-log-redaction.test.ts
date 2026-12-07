import { describe, expect, it, vi } from 'vitest';
import { logError } from '@/observability/error-log';

const create = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => vi.fn());
const connect = vi.hoisted(() => vi.fn());

vi.mock('@/lib/mongoose', () => ({ connectMongoose: connect }));
vi.mock('@/models/observability/ErrorLog', () => ({ ErrorLogModel: { create } }));
vi.mock('@/observability/log-webhook', () => ({ notifyAdminLogWebhook: notify }));

describe('error log redaction', () => {
  it('redacts secret-like metadata and bearer values before persistence', async () => {
    create.mockResolvedValueOnce({ toObject: () => ({}) });
    await logError({
      source: 'test',
      error: new Error('authorization: Bearer super-secret-token'),
      metadata: {
        apiKey: 'secret-api-key',
        nested: { password: 'secret-password', safe: 'visible' },
        message: 'token=inline-secret',
      },
    });

    const payload = create.mock.calls[0][0];
    expect(JSON.stringify(payload)).not.toContain('secret-api-key');
    expect(JSON.stringify(payload)).not.toContain('secret-password');
    expect(JSON.stringify(payload)).not.toContain('super-secret-token');
    expect(payload.metadata.nested.safe).toBe('visible');
  });
});
