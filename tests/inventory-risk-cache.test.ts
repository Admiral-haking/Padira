import { describe, expect, it, vi, beforeEach } from 'vitest';

const aggregateMock = vi.fn();

vi.mock('@/models/catalog/Product', () => ({
  default: { aggregate: aggregateMock },
}));

vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/services/notifications/admin-inventory-alert', () => ({
  notifyAdminInventoryAlertLater: vi.fn(),
}));

const { getCachedInventoryRiskSummary, invalidateInventoryRiskSummaryCache } =
  await import('@/services/inventory/inventory-risk-sweep');

function riskRow(variantId: string, riskScore: number) {
  return {
    _id: 'p1',
    variantId,
    quantity: 0,
    baseQuantity: 2,
    reservedTotal: 3,
    expectedAvailable: 0,
    overReservedBy: 1,
    riskScore,
  };
}

function aggregateResult(rows: unknown[]) {
  return { exec: vi.fn().mockResolvedValue(rows) };
}

describe('inventory risk summary cache', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateInventoryRiskSummaryCache();
    delete process.env.INVENTORY_RISK_CACHE_SECONDS;
  });

  it('serves a repeated read from cache instead of re-running the aggregate', async () => {
    aggregateMock.mockReturnValue(aggregateResult([riskRow('v1', 100)]));

    const first = await getCachedInventoryRiskSummary(50);
    const second = await getCachedInventoryRiskSummary(50);

    expect(aggregateMock).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });

  it('recounts when a smaller page is served from a larger cached one', async () => {
    aggregateMock.mockReturnValue(
      aggregateResult([riskRow('v1', 100), riskRow('v2', 100), riskRow('v3', 45)]),
    );

    await getCachedInventoryRiskSummary(200);
    const small = await getCachedInventoryRiskSummary(2);

    expect(aggregateMock).toHaveBeenCalledTimes(1);
    expect(small.rows).toHaveLength(2);
    expect(small.total).toBe(2);
    expect(small.critical).toBe(2);
    expect(small.warning).toBe(0);
  });

  it('re-runs the aggregate when a larger page is requested than was cached', async () => {
    aggregateMock.mockReturnValue(aggregateResult([riskRow('v1', 100)]));

    await getCachedInventoryRiskSummary(10);
    await getCachedInventoryRiskSummary(100);

    expect(aggregateMock).toHaveBeenCalledTimes(2);
  });

  it('drops the cache after a write invalidates it', async () => {
    aggregateMock.mockReturnValue(aggregateResult([riskRow('v1', 100)]));

    await getCachedInventoryRiskSummary(50);
    invalidateInventoryRiskSummaryCache();
    await getCachedInventoryRiskSummary(50);

    expect(aggregateMock).toHaveBeenCalledTimes(2);
  });

  it('bypasses the cache entirely when the TTL is set to zero', async () => {
    process.env.INVENTORY_RISK_CACHE_SECONDS = '0';
    aggregateMock.mockReturnValue(aggregateResult([riskRow('v1', 100)]));

    await getCachedInventoryRiskSummary(50);
    await getCachedInventoryRiskSummary(50);

    expect(aggregateMock).toHaveBeenCalledTimes(2);
  });
});
