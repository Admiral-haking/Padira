import { describe, expect, it, vi, beforeEach } from 'vitest';

const movementAggregate = vi.fn();
const syncJobAggregate = vi.fn();
const baleAggregate = vi.fn();

vi.mock('@/models/inventory/MarketplaceInventoryMovement', () => ({
  default: { aggregate: movementAggregate },
}));
vi.mock('@/models/sync/job', () => ({ SyncJobModel: { aggregate: syncJobAggregate } }));
vi.mock('@/models/notifications/BaleNotificationLog', () => ({
  BaleNotificationLogModel: { aggregate: baleAggregate },
}));

const { getOperationalMetrics } = await import('@/services/observability/operational-metrics');

function aggregateResult(rows: unknown[]) {
  return { exec: vi.fn().mockResolvedValue(rows) };
}

describe('operational metrics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    movementAggregate.mockReturnValue(aggregateResult([]));
    syncJobAggregate.mockReturnValue(aggregateResult([]));
    baleAggregate.mockReturnValue(aggregateResult([]));
  });

  it('totals oversell across channels and keeps the per-channel split', async () => {
    movementAggregate.mockReturnValue(
      aggregateResult([
        { _id: 'digikala', events: 3, units: 7 },
        { _id: 'snapp', events: 1, units: 2 },
      ]),
    );

    const metrics = await getOperationalMetrics(24);

    expect(metrics.oversellEvents).toBe(4);
    expect(metrics.oversellUnits).toBe(9);
    expect(metrics.shortfallByChannel).toEqual([
      { channel: 'digikala', events: 3, units: 7 },
      { channel: 'snapp', events: 1, units: 2 },
    ]);
  });

  it('counts oversell from the ledger, only where a shortfall was recorded', async () => {
    await getOperationalMetrics(24);

    const pipeline = movementAggregate.mock.calls[0][0];
    // The shortfall filter is what makes this "oversell" rather than "sales".
    expect(JSON.stringify(pipeline)).toContain('adjustments.shortfall');
    expect(JSON.stringify(pipeline)).toContain('$unwind');
  });

  it('converts sync durations to seconds', async () => {
    syncJobAggregate.mockReturnValue(
      aggregateResult([{ _id: 'stock-to-services', runs: 4, avgMs: 2500, maxMs: 9100 }]),
    );

    const metrics = await getOperationalMetrics(24);

    expect(metrics.syncDurations).toEqual([
      { type: 'stock-to-services', runs: 4, averageSeconds: 2.5, maxSeconds: 9.1 },
    ]);
  });

  it('reports alert deliveries per status', async () => {
    baleAggregate.mockReturnValue(
      aggregateResult([
        { _id: 'sent', count: 12 },
        { _id: 'failed', count: 2 },
      ]),
    );

    const metrics = await getOperationalMetrics(24);

    expect(metrics.alertDelivery).toEqual([
      { status: 'sent', count: 12 },
      { status: 'failed', count: 2 },
    ]);
  });

  it('clamps an absurd window instead of scanning everything', async () => {
    const metrics = await getOperationalMetrics(99_999);

    expect(metrics.windowHours).toBe(24 * 30);
  });

  it('reports zeroes on a quiet day rather than failing', async () => {
    const metrics = await getOperationalMetrics(24);

    expect(metrics.oversellEvents).toBe(0);
    expect(metrics.oversellUnits).toBe(0);
    expect(metrics.shortfallByChannel).toEqual([]);
    expect(metrics.generatedAt).toEqual(expect.any(String));
  });
});
