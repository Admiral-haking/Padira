import { describe, expect, it } from 'vitest';

import { planMarketplaceResyncTargets } from '@/services/sync/marketplace-resync-planner';

describe('planMarketplaceResyncTargets', () => {
  it('fans out active linked vendors across all services and preserves zero stock', () => {
    const result = planMarketplaceResyncTargets({
      variantId: 'v1',
      expectedStock: 0,
      reservationSnapshot: { site: 2 },
      rows: [
        { service: 'dgk', vendorId: 'd1', barcode: 'sku-1', remoteId: '101' },
        { service: 'bsl', vendorId: 'b1', barcode: 'sku-1' },
        { service: 'snp', vendorId: 's1', barcode: 'sku-1' },
      ],
    });

    expect(result.blocked).toHaveLength(0);
    expect(result.targets).toHaveLength(3);
    expect(result.targets.every((target) => target.expectedStock === 0)).toBe(true);
  });

  it('deduplicates the same service/vendor/barcode/remote target', () => {
    const result = planMarketplaceResyncTargets({
      variantId: 'v1',
      expectedStock: 4,
      reservationSnapshot: {},
      rows: [
        { service: 'dgk', vendorId: 'd1', barcode: 'sku-1', remoteId: '101' },
        { service: 'dgk', vendorId: 'd1', barcode: 'sku-1', remoteId: '101' },
      ],
    });

    expect(result.targets).toHaveLength(1);
  });

  it('blocks incomplete and conflicted mappings but ignores a legacy local freeze', () => {
    const result = planMarketplaceResyncTargets({
      variantId: 'v1',
      expectedStock: 3,
      reservationSnapshot: { site: 1 },
      rows: [
        { service: 'dgk', vendorId: 'd1', barcode: 'sku-1' },
        { service: 'bsl', vendorId: '', barcode: 'sku-2' },
        { service: 'snp', vendorId: 's1', barcode: 'sku-3', frozen: true },
        { service: 'bsl', vendorId: 'b1', barcode: 'sku-4', conflict: true },
      ],
    });

    expect(result.targets).toHaveLength(1);
    expect(result.blocked.map((item) => item.reason)).toEqual([
      'missing_remote_id',
      'missing_vendor',
      'conflict',
    ]);
    expect(result.targets[0]).toMatchObject({ service: 'snp', vendorId: 's1' });
  });
});
