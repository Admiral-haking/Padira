import { describe, expect, it, vi, beforeEach } from 'vitest';

const invoiceFind = vi.fn();
const trackerFind = vi.fn();
const serviceInfoFind = vi.fn();

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue({}) }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/holoo/constants/config', () => ({
  HOLOO_CONNECTION_ID: 'default',
  isHolooConfigured: () => true,
}));
vi.mock('@/models/orders/Invoice', () => ({ InvoiceModel: { find: invoiceFind } }));
vi.mock('@/tracking', () => ({ TrackerModel: { find: trackerFind } }));
vi.mock('@/models/settings/serviceInfo', () => ({ default: { find: serviceInfoFind } }));
vi.mock('@/services/holoo/sync-failure-note', () => ({
  getHolooSyncFailureNotes: vi.fn().mockResolvedValue(new Map()),
  holooRetryPolicy: () => ({ maxAttempts: 8, backoffMinutes: 15 }),
  shouldRetryHolooDocument: () => ({ retry: true }),
}));
vi.mock('@/services/holoo/sync-invoice', () => ({
  isHolooAutoSyncEnabled: () => true,
  syncInvoiceToHoloo: vi.fn(),
  syncReturnToHoloo: vi.fn(),
  syncTrackerToHoloo: vi.fn(),
  syncTrackerReturnToHoloo: vi.fn(),
}));
vi.mock('@/services/settings/settingsService', () => ({
  getSchedulerConfig: vi.fn().mockResolvedValue({ holooAutoSweepPeriodMinutes: 2 }),
}));

const { getHolooAutoSyncHealth } = await import('@/services/holoo/auto-sync-sweep');

/** Mongoose chain the sweep uses: find().sort().skip().limit().select().lean() */
function page(rows: unknown[]) {
  const chain: any = {};
  for (const method of ['sort', 'skip', 'limit', 'select']) chain[method] = () => chain;
  chain.lean = async () => rows;
  return chain;
}

const PAID = [{ number: 'INV-100' }, { number: 'INV-101' }];
const CANCELED = [{ number: 'INV-200' }, { number: 'INV-201' }, { number: 'INV-202' }];

// Only INV-100 and INV-200 actually posted a sale into Holoo. INV-202 has a
// marker but it is a `skipped` one, carrying no ErpCode.
const MARKERS: Record<string, unknown> = {
  'invoice:INV-100': { erpcode: 'a' },
  'invoice:INV-200': { erpcode: 'b' },
  'invoice:INV-202': { skipped: true, reason: 'deleted_products' },
};

describe('holoo return backlog counts only reversible documents', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    invoiceFind.mockImplementation((query: any) =>
      page(query?.status === 'paid' ? PAID : CANCELED),
    );
    trackerFind.mockImplementation(() => page([]));
    serviceInfoFind.mockImplementation((filter: any) => ({
      lean: async () =>
        (filter?.id?.$in ?? [])
          .filter((id: string) => id in MARKERS)
          .map((id: string) => ({ id, data: MARKERS[id] })),
    }));
  });

  it('excludes canceled invoices whose sale never reached Holoo', async () => {
    const health = await getHolooAutoSyncHealth();

    // INV-200 alone: its sale posted, so a return can reverse it.
    // INV-201 never posted and INV-202 was skipped — syncReturnToHoloo would
    // bail on both with no_prior_sale, so counting them as pending inflated the
    // backlog and, in the sweep, refilled the batch with them on every run.
    expect(health.pending.invoiceReturns).toBe(1);
  });

  it('still counts an unsynced paid invoice as pending', async () => {
    const health = await getHolooAutoSyncHealth();

    expect(health.pending.invoices).toBe(1);
  });
});
