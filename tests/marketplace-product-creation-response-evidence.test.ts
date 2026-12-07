import { describe, expect, it } from 'vitest';
import { buildProviderResponseEvidence } from '../src/services/marketplace/product-creation/provider-response-evidence';

describe('marketplace provider response evidence', () => {
  it('redacts credential-like fields and separates transport from business status', () => {
    const evidence = buildProviderResponseEvidence({
      platform: 'digikala',
      vendorId: 'vendor-1',
      requestId: 'request-1',
      attempt: 1,
      startedAt: '2026-11-01T10:00:00.000Z',
      finishedAt: '2026-11-01T10:00:01.500Z',
      httpStatus: 200,
      request: {
        headers: { authorization: 'Bearer secret', cookie: 'session=secret' },
        token: 'secret',
        supplier_code: 'SKU-1',
      },
      response: { status: 'accepted', message: 'created' },
      readbackVerified: false,
      error: { code: 'TIMEOUT', message: 'read-back timed out' },
    });

    expect(evidence).toMatchObject({
      platform: 'digikala',
      vendorId: 'vendor-1',
      requestId: 'request-1',
      attempt: 1,
      durationMs: 1500,
      httpStatus: 200,
      providerStatus: 'accepted',
      classification: 'timeout',
      readbackVerified: false,
      redacted: true,
    });
    expect(JSON.stringify(evidence)).not.toContain('secret');
    expect(JSON.stringify(evidence)).not.toContain('Bearer');
  });

  it('caps large request and response summaries', () => {
    const evidence = buildProviderResponseEvidence({
      platform: 'basalaam',
      vendorId: 'vendor-1',
      requestId: 'request-2',
      attempt: 2,
      startedAt: '2026-11-01T10:00:00.000Z',
      finishedAt: '2026-11-01T10:00:02.000Z',
      request: { description: 'x'.repeat(20_000) },
      response: { body: 'y'.repeat(20_000) },
      readbackVerified: true,
    });

    expect(evidence.requestSummary.truncated).toBe(true);
    expect(evidence.responseSummary.truncated).toBe(true);
    expect(evidence.requestSummary.text.length).toBeLessThanOrEqual(4096);
    expect(evidence.responseSummary.text.length).toBeLessThanOrEqual(4096);
  });
});
