import { describe, expect, it } from 'vitest';
import { buildTrackingListMatch } from '@/services/tracking/tracking-list';

describe('tracking list filters', () => {
  it('escapes search input before creating regex filters', () => {
    const match = buildTrackingListMatch({ search: 'DKC(123).*' });

    expect(match.$or?.[0]?.['items.trackingCode'].source).toBe('DKC\\(123\\)\\.\\*');
  });

  it('combines location and missing tracking code filters', () => {
    const match = buildTrackingListMatch({
      location: 'تهران',
      hasTrackingCode: 'no',
    });

    expect(match.$and).toHaveLength(2);
    expect(match.$and?.[0].$or).toHaveLength(4);
    expect(match.$and?.[1].$or).toHaveLength(2);
  });

  it('keeps exact status filters and date range together', () => {
    const from = new Date('2026-01-01T00:00:00.000Z');
    const to = new Date('2026-01-31T23:59:59.999Z');
    const match = buildTrackingListMatch({
      serviceId: 'snappshop',
      orderStatus: 'processing',
      progressState: 'packed',
      from,
      to,
      hasTrackingCode: 'yes',
    });

    expect(match).toMatchObject({
      serviceId: 'snappshop',
      orderStatus: 'processing',
      progressState: 'packed',
      'items.trackingCode': { $exists: true, $nin: [null, ''] },
      createdAt: { $gte: from, $lte: to },
    });
  });
});
