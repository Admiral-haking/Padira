import { describe, expect, it, vi, beforeEach } from 'vitest';

const findMock = vi.fn();

vi.mock('@/holoo/constants/config', () => ({ HOLOO_CONNECTION_ID: 'main' }));
vi.mock('@/models/settings/serviceInfo', () => ({ default: { find: findMock } }));
vi.mock('@/services/settings/servicesService', () => ({
  getServiceInfo: vi.fn(),
  setServiceInfo: vi.fn(),
}));

const { getMarkerIdempotencyReport } = await import('@/services/holoo/marker-idempotency');
const { shouldRetryHolooDocument } = await import('@/services/holoo/sync-failure-note');

function findResult(rows: unknown[]) {
  return { lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }) };
}

function marker(id: string, data: Record<string, unknown>) {
  return { id, data };
}

describe('holoo marker idempotency report', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('flags two store documents pointing at one Holoo document', async () => {
    findMock.mockReturnValue(
      findResult([
        marker('invoice:1001', { erpcode: 'H-500', syncedAt: 1 }),
        marker('tracker:dgk:-:77', { erpcode: 'H-500', syncedAt: 2 }),
        marker('invoice:1002', { erpcode: 'H-501', syncedAt: 3 }),
      ]),
    );

    const report = await getMarkerIdempotencyReport();

    expect(report.stats.duplicate_erpcode).toBe(1);
    const issue = report.issues.find((item) => item.kind === 'duplicate_erpcode');
    expect(issue?.erpcode).toBe('H-500');
    expect(issue?.markerKeys.sort()).toEqual(['invoice:1001', 'tracker:dgk:-:77']);
    expect(report.synced).toBe(3);
  });

  it('flags a marker that claims to be synced without a Holoo code', async () => {
    findMock.mockReturnValue(findResult([marker('invoice:1003', { syncedAt: 123 })]));

    const report = await getMarkerIdempotencyReport();

    expect(report.stats.synced_without_erpcode).toBe(1);
    expect(report.issues[0].markerKeys).toEqual(['invoice:1003']);
  });

  it('flags an unresolved conflict but not a reconciled one', async () => {
    findMock.mockReturnValue(
      findResult([
        marker('invoice:1004', { conflict: true }),
        marker('invoice:1005', { conflict: true, reconciled: true, erpcode: 'H-9' }),
      ]),
    );

    const report = await getMarkerIdempotencyReport();

    expect(report.stats.unresolved_conflict).toBe(1);
    expect(report.issues[0].markerKeys).toEqual(['invoice:1004']);
  });

  it('flags a permanent skip with no recorded reason', async () => {
    findMock.mockReturnValue(
      findResult([
        marker('invoice:1006', { skipped: true }),
        marker('invoice:1007', { skipped: true, reason: 'deleted_products' }),
      ]),
    );

    const report = await getMarkerIdempotencyReport();

    expect(report.stats.skipped_without_reason).toBe(1);
    expect(report.skipped).toBe(2);
  });

  it('reports a clean marker table with no issues', async () => {
    findMock.mockReturnValue(
      findResult([
        marker('invoice:1', { erpcode: 'H-1', syncedAt: 1 }),
        marker('return:2', { erpcode: 'H-2', syncedAt: 2 }),
        marker('tracker:snapp:-:3', { erpcode: 'H-3', syncedAt: 3 }),
        marker('tracker-return:dgk:vendor-a:4', { erpcode: 'H-4', syncedAt: 4 }),
      ]),
    );

    const report = await getMarkerIdempotencyReport();

    expect(report.issues).toEqual([]);
    expect(report.byKind).toEqual({ invoices: 1, returns: 2, trackers: 1 });
    expect(report.scanned).toBe(4);
  });
});

describe('holoo retry policy', () => {
  beforeEach(() => {
    delete process.env.HOLOO_MAX_SYNC_ATTEMPTS;
    delete process.env.HOLOO_RETRY_BACKOFF_MINUTES;
  });

  const policy = { maxAttempts: 3, backoffMinutes: 10 };

  it('always retries a document that has never failed', () => {
    expect(shouldRetryHolooDocument(undefined, Date.now(), policy)).toEqual({ retry: true });
  });

  it('holds a recent failure back until its backoff window passes', () => {
    const now = Date.now();
    const note = { at: now - 60_000, message: 'x', attempts: 1 };

    expect(shouldRetryHolooDocument(note, now, policy)).toMatchObject({
      retry: false,
      reason: 'backoff',
    });
    // The window widens with each attempt, so a later check still succeeds.
    expect(shouldRetryHolooDocument(note, now + 11 * 60_000, policy).retry).toBe(true);
  });

  it('gives up after the configured attempt cap', () => {
    const note = { at: 0, message: 'x', attempts: 3 };

    expect(shouldRetryHolooDocument(note, Date.now(), policy)).toMatchObject({
      retry: false,
      reason: 'exhausted',
    });
  });

  it('never gives up when the cap is zero', () => {
    const note = { at: 0, message: 'x', attempts: 999 };

    expect(
      shouldRetryHolooDocument(note, Date.now(), { maxAttempts: 0, backoffMinutes: 0 }).retry,
    ).toBe(true);
  });
});
