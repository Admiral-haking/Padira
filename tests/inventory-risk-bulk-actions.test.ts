import { describe, expect, it, vi, beforeEach } from 'vitest';

const aggregateMock = vi.fn();
const notifyAdminMock = vi.fn();
const logErrorLaterMock = vi.fn();

vi.mock('@/models/catalog/Product', () => ({
  default: { aggregate: aggregateMock },
}));

vi.mock('@/observability/error-log', () => ({
  logErrorLater: logErrorLaterMock,
}));

vi.mock('@/services/notifications/admin-inventory-alert', () => ({
  notifyAdminInventoryAlertLater: notifyAdminMock,
}));

const { notifyInventoryRiskSelection } = await import('@/services/inventory/inventory-risk-sweep');

function aggregateResult(rows: unknown[]) {
  return { exec: vi.fn().mockResolvedValue(rows) };
}

function riskRow(variantId: string, riskScore: number) {
  return {
    _id: 'product-1',
    variantId,
    sku: `SKU-${variantId}`,
    barcode: `BC-${variantId}`,
    quantity: 0,
    baseQuantity: 2,
    reservedTotal: 3,
    expectedAvailable: 0,
    overReservedBy: 1,
    riskScore,
  };
}

describe('inventory risk manual notify', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('alerts only for the selected variants that are still open risks', async () => {
    aggregateMock.mockReturnValue(
      aggregateResult([riskRow('v1', 100), riskRow('v2', 45), riskRow('v3', 100)]),
    );

    const result = await notifyInventoryRiskSelection(['v1', 'v3', 'missing']);

    expect(result.count).toBe(2);
    expect(notifyAdminMock).toHaveBeenCalledTimes(1);
    const payload = notifyAdminMock.mock.calls[0][0];
    expect(payload.payloadSummary).toContain('selected=2');
    expect(payload.lines.join(' ')).toContain('BC-v1');
    expect(payload.lines.join(' ')).not.toContain('BC-v2');
  });

  it('stays silent when none of the selected variants are open risks', async () => {
    aggregateMock.mockReturnValue(aggregateResult([riskRow('v9', 100)]));

    const result = await notifyInventoryRiskSelection(['v1']);

    expect(result.count).toBe(0);
    expect(notifyAdminMock).not.toHaveBeenCalled();
  });

  it('does nothing for an empty selection', async () => {
    const result = await notifyInventoryRiskSelection([]);

    expect(result.count).toBe(0);
    expect(aggregateMock).not.toHaveBeenCalled();
    expect(notifyAdminMock).not.toHaveBeenCalled();
  });
});
