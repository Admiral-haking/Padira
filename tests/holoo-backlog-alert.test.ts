import { describe, expect, it, vi, beforeEach } from 'vitest';

const notifyAdminMock = vi.fn();
const logErrorLaterMock = vi.fn();
const serviceInfoFind = vi.fn();

vi.mock('@/observability/error-log', () => ({ logErrorLater: logErrorLaterMock }));
vi.mock('@/services/notifications/admin-inventory-alert', () => ({
  notifyAdminInventoryAlertLater: notifyAdminMock,
}));
vi.mock('@/models/settings/serviceInfo', () => ({ default: { find: serviceInfoFind } }));
vi.mock('@/holoo/constants/config', () => ({ HOLOO_CONNECTION_ID: 'main' }));

const { reportHolooBacklog, totalHolooBacklog } = await import('@/services/holoo/backlog-alert');
const { getHolooDailySummary, formatHolooDailySummaryLines } =
  await import('@/services/holoo/daily-summary');

type Health = Parameters<typeof reportHolooBacklog>[0];

function health(pending: Partial<Health['pending']>, enabled = true): Health {
  return {
    enabled,
    running: false,
    scanWindow: 200,
    batchSize: 10,
    lastRunAt: Date.now(),
    pending: {
      invoices: 0,
      trackers: 0,
      invoiceReturns: 0,
      trackerReturns: 0,
      ...pending,
    },
    deferred: {
      invoices: 0,
      trackers: 0,
      invoiceReturns: 0,
      trackerReturns: 0,
    },
  };
}

function findResult(rows: unknown[]) {
  return { lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }) };
}

function marker(id: string, data: Record<string, unknown>) {
  return { id, data };
}

describe('holoo backlog alert', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const state = globalThis as Record<string, unknown>;
    delete state.__holooBacklogAlertAt;
    delete state.__holooBacklogAlertLevel;
    delete process.env.HOLOO_BACKLOG_ALERT_THRESHOLD;
    delete process.env.HOLOO_BACKLOG_ALERT_ENABLED;
  });

  it('sums every pending kind into one backlog number', () => {
    expect(
      totalHolooBacklog(health({ invoices: 3, trackers: 4, invoiceReturns: 1, trackerReturns: 2 })),
    ).toBe(10);
  });

  it('stays quiet below the threshold', () => {
    const result = reportHolooBacklog(health({ invoices: 5 }));

    expect(result).toMatchObject({ alerted: false, reason: 'below_threshold' });
    expect(notifyAdminMock).not.toHaveBeenCalled();
  });

  it('alerts once the backlog crosses the threshold', () => {
    process.env.HOLOO_BACKLOG_ALERT_THRESHOLD = '10';

    const result = reportHolooBacklog(health({ invoices: 7, trackers: 5 }));

    expect(result).toMatchObject({ total: 12, threshold: 10, alerted: true });
    expect(notifyAdminMock).toHaveBeenCalledTimes(1);
    expect(notifyAdminMock.mock.calls[0][0].lines.join(' ')).toContain('۱۲');
  });

  it('does not repeat the same backlog level during the quiet period', () => {
    process.env.HOLOO_BACKLOG_ALERT_THRESHOLD = '10';

    reportHolooBacklog(health({ invoices: 12 }));
    const second = reportHolooBacklog(health({ invoices: 12 }));

    expect(second).toMatchObject({ alerted: false, reason: 'quiet_period' });
    expect(notifyAdminMock).toHaveBeenCalledTimes(1);
  });

  it('re-alerts when the backlog grows further', () => {
    process.env.HOLOO_BACKLOG_ALERT_THRESHOLD = '10';

    reportHolooBacklog(health({ invoices: 12 }));
    const worse = reportHolooBacklog(health({ invoices: 30 }));

    expect(worse.alerted).toBe(true);
    expect(notifyAdminMock).toHaveBeenCalledTimes(2);
  });

  it('treats a backlog as expected when auto-sync is switched off', () => {
    process.env.HOLOO_BACKLOG_ALERT_THRESHOLD = '1';

    const result = reportHolooBacklog(health({ invoices: 50 }, false));

    expect(result).toMatchObject({ alerted: false, reason: 'auto_sync_disabled' });
    expect(notifyAdminMock).not.toHaveBeenCalled();
  });
});

describe('holoo daily summary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('counts only markers written today and groups skips by reason', async () => {
    const today = Date.now();
    const yesterday = today - 36 * 3600_000;
    serviceInfoFind.mockReturnValue(
      findResult([
        marker('invoice:1001', { syncedAt: today }),
        marker('tracker:dgk:-:55', { syncedAt: today }),
        marker('return:1002', { syncedAt: today }),
        marker('tracker-return:snapp:vendor-a:1003', { syncedAt: today }),
        marker('invoice:900', { syncedAt: yesterday }),
        marker('invoice:1003', { syncedAt: today, skipped: true, reason: 'مبلغ صفر' }),
        marker('invoice:1004', { syncedAt: today, skipped: true, reason: 'مبلغ صفر' }),
        marker('invoice:1005', { syncedAt: today, skipped: true, reason: 'مشتری نامعتبر' }),
        marker('invoice:800', { syncedAt: yesterday, skipped: true, reason: 'قدیمی' }),
      ]),
    );

    const summary = await getHolooDailySummary();

    expect(summary.syncedToday).toBe(4);
    expect(summary.byKind).toEqual({ invoices: 1, returns: 2, trackers: 1 });
    expect(summary.skippedToday).toBe(3);
    // Open skips include yesterday's, since they are still unresolved.
    expect(summary.skippedTotal).toBe(4);
    expect(summary.topSkipReasons[0]).toEqual({ reason: 'مبلغ صفر', count: 2 });
  });

  it('renders a readable summary block', async () => {
    serviceInfoFind.mockReturnValue(findResult([]));

    const lines = formatHolooDailySummaryLines(await getHolooDailySummary());

    expect(lines[0]).toBe('وضعیت هلو امروز');
    expect(lines.join(' ')).toContain('ثبت‌شده');
  });
});
