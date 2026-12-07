import { describe, expect, it } from 'vitest';
import {
  buildRetryPreview,
  canCancelMarketplaceChild,
  canRetryMarketplaceChild,
} from '../src/services/marketplace/product-creation/orchestration';

describe('marketplace product creation recovery contracts', () => {
  it('builds a selected retry preview with destination and attempt evidence', () => {
    expect(
      buildRetryPreview([
        {
          jobId: 'job-1',
          status: 'pending_reconciliation',
          attempts: 2,
          destination: { platform: 'digikala', vendorId: 'vendor-1', categoryId: '42' },
          lastError: 'readback timeout',
          result: { requestId: 'request-1', supplierCodes: ['SKU-1'] },
        },
        {
          jobId: 'job-2',
          status: 'succeeded',
          attempts: 1,
          destination: { platform: 'basalaam', vendorId: 'vendor-2', categoryId: '84' },
        },
      ]),
    ).toEqual([
      {
        jobId: 'job-1',
        previousStatus: 'pending_reconciliation',
        attempts: 2,
        reason: 'readback timeout',
        requestId: 'request-1',
        destination: { platform: 'digikala', vendorId: 'vendor-1', categoryId: '42' },
        supplierCodes: ['SKU-1'],
      },
    ]);
  });

  it('allows retry only for unresolved child states and cancel only before claim', () => {
    expect(canRetryMarketplaceChild('failed')).toBe(true);
    expect(canRetryMarketplaceChild('pending_reconciliation')).toBe(true);
    expect(canRetryMarketplaceChild('running')).toBe(false);
    expect(canRetryMarketplaceChild('succeeded')).toBe(false);
    expect(canCancelMarketplaceChild('queued')).toBe(true);
    expect(canCancelMarketplaceChild('running')).toBe(false);
    expect(canCancelMarketplaceChild('succeeded')).toBe(false);
  });
});
