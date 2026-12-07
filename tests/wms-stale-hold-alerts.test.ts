import { describe, expect, it, vi } from 'vitest';

const aggregate = vi.hoisted(() => vi.fn());

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/wms/WmsReservation', () => ({ default: { aggregate } }));
vi.mock('@/models/catalog/Product', () => ({ default: { aggregate: vi.fn() } }));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({ default: { aggregate: vi.fn() } }));
vi.mock('@/models/wms/WmsLocation', () => ({ default: { find: vi.fn() } }));
vi.mock('@/models/wms/WmsMovement', () => ({ default: { aggregate: vi.fn() } }));
vi.mock('@/services/wms/reconcileService', () => ({
  expiringBalances: vi.fn(),
  fefoPickPlan: vi.fn(),
}));

describe('WMS stale order holds', () => {
  it('only reports active holds older than the stale threshold', async () => {
    aggregate.mockReturnValue({ exec: vi.fn().mockResolvedValue([]) });
    const { getStaleHolds, WMS_STALE_HOLD_AGE_MS } =
      await import('@/services/wms/analyticsService');

    await getStaleHolds('MAIN');

    const [pipeline] = aggregate.mock.calls[0];
    const match = pipeline[0].$match;
    expect(match.status).toBe('active');
    expect(match.warehouseCode).toBe('MAIN');
    // A released or shipped hold has already given its units back — only an
    // order that never came back for them is an alert.
    const threshold = match.createdAt.$lte as Date;
    const age = Date.now() - threshold.getTime();
    expect(Math.abs(age - WMS_STALE_HOLD_AGE_MS)).toBeLessThan(5_000);
  });

  it('reports across every warehouse when none is given', async () => {
    aggregate.mockReturnValue({ exec: vi.fn().mockResolvedValue([]) });
    const { getStaleHolds } = await import('@/services/wms/analyticsService');

    await getStaleHolds();

    const [pipeline] = aggregate.mock.calls.at(-1)!;
    expect(pipeline[0].$match).not.toHaveProperty('warehouseCode');
  });
});
