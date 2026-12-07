import { beforeEach, describe, expect, it, vi } from 'vitest';

const ensureTrackerIndexes = vi.fn();
const backfillDgkOrdersToTracking = vi.fn();
const syncDgkVendorsOrders = vi.fn();
const syncBslVendorsOrders = vi.fn();
const syncSnpVendorsOrders = vi.fn();
const invoiceFind = vi.fn();
const trackerFindOne = vi.fn();
const syncInvoiceTracker = vi.fn();
const logErrorLater = vi.fn();
const failCloseMarketplaceChannels = vi.fn();

vi.mock('@/tracking', () => ({
  ensureTrackerIndexes,
  TrackerModel: {
    findOne: trackerFindOne,
  },
}));

vi.mock('@/services/digikala/backfill-tracking', () => ({
  backfillDgkOrdersToTracking,
}));

vi.mock('@/digikala', () => ({
  isDigikalaSyncEnabled: vi.fn(() => false),
  syncDgkVendorsOrders,
  syncDgkVendorsVariants: vi.fn(),
}));

vi.mock('@/basalaam', () => ({
  syncBslVendorsOrders,
  syncBslVendorsVariants: vi.fn(),
}));

vi.mock('@/snapp', () => ({
  syncSnpVendorsOrders,
  syncSnpVendorsVariants: vi.fn(),
}));

vi.mock('@/models/orders/Invoice', () => ({
  InvoiceModel: {
    find: invoiceFind,
  },
}));

vi.mock('@/services/orders/invoiceService', () => ({
  syncInvoiceTracker,
}));

vi.mock('@/observability/error-log', () => ({
  logErrorLater,
}));

vi.mock('@/services/inventory/orphan-marketplace-guard', () => ({
  enforceOrphanMarketplaceFailClosed: vi.fn(),
  failCloseMarketplaceChannels,
}));

describe('orders sync best-effort orchestration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ensureTrackerIndexes.mockResolvedValue(undefined);
    backfillDgkOrdersToTracking.mockResolvedValue({ synced: 0 });
    syncDgkVendorsOrders.mockResolvedValue({ vendors: 1, failed: 0 });
    syncBslVendorsOrders.mockResolvedValue({ vendors: 1, failed: 0 });
    syncSnpVendorsOrders.mockResolvedValue({ vendors: 1, failed: 0 });
    invoiceFind.mockResolvedValue([{ number: 'INV-1' }]);
    trackerFindOne.mockResolvedValue(null);
    syncInvoiceTracker.mockResolvedValue(undefined);
    failCloseMarketplaceChannels.mockResolvedValue({
      found: 2,
      zeroed: 2,
      failed: 0,
      errors: [],
    });
  });

  it('returns a service summary and still builds site trackers when one marketplace fails', async () => {
    syncSnpVendorsOrders.mockRejectedValue(new Error('snapp_down'));

    const { syncServicesOrders } = await import('@/sync');
    const error = await syncServicesOrders().catch((reason) => reason);
    const result = error.result;

    expect(error).toBeInstanceOf(AggregateError);
    expect(error.message).toBe('orders_sync_1_services_failed');
    expect(result.services.failed).toBe(1);
    // Digikala is disabled in this test environment, so only Basalam succeeds.
    expect(result.services.succeeded).toBe(1);
    expect(result.services.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ service: 'snapp', status: 'rejected', error: 'snapp_down' }),
      ]),
    );
    expect(syncInvoiceTracker).toHaveBeenCalledWith(expect.objectContaining({ number: 'INV-1' }));
    expect(failCloseMarketplaceChannels).toHaveBeenCalledWith(['snapp']);
    expect(logErrorLater).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'sync.orders.services',
      }),
    );
  }, 15_000);
});
