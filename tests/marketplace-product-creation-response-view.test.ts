import { describe, expect, it } from 'vitest';
import { buildResponseView } from '../src/services/marketplace/product-creation/response-view';
import { buildProviderResponseEvidence } from '../src/services/marketplace/product-creation/provider-response-evidence';

describe('marketplace product creation response view', () => {
  it('does not present HTTP 200 timeout as an HTTP error', () => {
    const evidence = buildProviderResponseEvidence({
      platform: 'digikala',
      vendorId: 'vendor-1',
      requestId: 'request-1',
      attempt: 1,
      startedAt: '2026-11-01T10:00:00.000Z',
      finishedAt: '2026-11-01T10:00:01.000Z',
      httpStatus: 200,
      request: { supplier_code: 'SKU-1' },
      response: { status: 'accepted' },
      readbackVerified: false,
      error: { code: 'TIMEOUT' },
    });

    const view = buildResponseView(evidence);
    expect(view.severity).toBe('warning');
    expect(view.title).toContain('read-back');
    expect(view.lines.join('\n')).toContain('HTTP 200');
    expect(view.lines.join('\n')).not.toContain('خطای HTTP');
  });

  it('shows provider classification and bounded summaries without secrets', () => {
    const evidence = buildProviderResponseEvidence({
      platform: 'basalaam',
      vendorId: 'vendor-1',
      requestId: 'request-2',
      attempt: 2,
      startedAt: '2026-11-01T10:00:00.000Z',
      finishedAt: '2026-11-01T10:00:01.000Z',
      httpStatus: 422,
      request: { authorization: 'Bearer hidden', name: 'کالا' },
      response: { message: 'ویژگی اجباری کامل نیست' },
      readbackVerified: false,
      error: { code: 'VALIDATION' },
    });

    const view = buildResponseView(evidence);
    expect(view.severity).toBe('error');
    expect(view.lines.join('\n')).toContain('validation');
    expect(view.lines.join('\n')).toContain('ویژگی اجباری');
    expect(view.lines.join('\n')).not.toContain('hidden');
    expect(view.lines.join('\n')).not.toContain('Bearer');
  });
});
