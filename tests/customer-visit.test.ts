import { describe, expect, it, vi } from 'vitest';

vi.mock('@/models/observability/CustomerVisitEvent', () => ({
  CustomerVisitEventModel: {
    create: vi.fn(),
  },
}));

import { CustomerVisitEventModel } from '@/models/observability/CustomerVisitEvent';
import {
  recordCustomerVisit,
  sanitizeCustomerVisitPayload,
} from '@/services/observability/customer-visit';

describe('customer visit observability', () => {
  it('sanitizes public payloads and rejects invalid paths', () => {
    expect(
      sanitizeCustomerVisitPayload({
        sessionId: 's1',
        visitorId: 'v1',
        path: 'https://evil.example/path',
      }),
    ).toBeNull();

    const payload = sanitizeCustomerVisitPayload({
      sessionId: 's1',
      visitorId: 'v1',
      eventType: 'heartbeat',
      path: '/product/shoe?utm_source=x',
      durationMs: 42_000,
      device: 'mobile',
      viewport: { width: 390, height: 844 },
    });

    expect(payload).toMatchObject({
      sessionId: 's1',
      visitorId: 'v1',
      eventType: 'heartbeat',
      path: '/product/shoe?utm_source=x',
      durationMs: 42_000,
      device: 'mobile',
      viewport: { width: 390, height: 844 },
    });
  });

  it('hashes ip addresses before persistence', async () => {
    await recordCustomerVisit({
      payload: {
        sessionId: 's1',
        visitorId: 'v1',
        eventType: 'pageview',
        path: '/store',
      },
      ip: '203.0.113.10',
      userAgent: 'Mozilla/5.0',
    });

    expect(CustomerVisitEventModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        ipHash: expect.any(String),
      }),
    );
    const saved = vi.mocked(CustomerVisitEventModel.create).mock.calls[0][0] as {
      ipHash?: string;
    };
    expect(saved).not.toHaveProperty('ip');
    expect(saved.ipHash).not.toBe('203.0.113.10');
    expect(saved.ipHash).toHaveLength(64);
  });
});
