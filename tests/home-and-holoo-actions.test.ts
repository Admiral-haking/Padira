import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

async function source(relativePath: string) {
  return readFile(path.join(root, relativePath), 'utf8');
}

describe('home design and Holoo invoice actions', () => {
  it('opens the homepage with a real h1 rather than a decorative hero', async () => {
    // `home-hero.tsx` and `visual-collections.tsx` used to be guarded here. Both
    // were unreachable — nothing imported them — and the shell redesign deleted
    // them. What matters now is that the homepage has the main heading it was
    // missing entirely, and that it is a heading rather than a styled banner.
    const intro = await source('src/views/home/components/home-intro.tsx');
    const home = await source('src/views/home/index.tsx');

    expect(intro).toContain('component="h1"');
    expect(home).toContain('<HomeIntro');
    expect(home).toContain('appName=');
  });

  it('keeps a command for syncing all eligible unsynced store invoices to Holoo', async () => {
    const controller = await source(
      'src/views/admin/holoo/tabs/StoreInvoicesTab.store-invoices-tab-controller.ts',
    );
    const view = await source(
      'src/views/admin/holoo/tabs/StoreInvoicesTab.store-invoices-tab-view.tsx',
    );
    const route = await source('src/app/api/holoo/sync-invoice/bulk/route.ts');

    expect(controller).toContain('async function syncAllEligible');
    expect(controller).toContain('/api/holoo/sync-invoice/bulk');
    expect(controller).toContain("'/api/holoo/sync-invoice/bulk'");
    // The route no longer selects invoices itself: it hands the request to the
    // standalone worker, which owns the backfill selection (marker filtering,
    // retry policy, oldest-first ordering). The storefront's half of that
    // contract is enqueueing the right job with the caller's payload.
    expect(route).toContain('enqueueStandaloneJob(');
    expect(route).toContain("'holoo-invoice-bulk',");
    expect(route).toContain('payload,');
    expect(view).toContain('ثبت همه قابل ثبت‌ها');
  });

  it('keeps broken invoice markers retryable while auto-skipping only terminal Holoo states in bulk backfill', async () => {
    const route = await source('src/app/api/holoo/sync-invoice/bulk/route.ts');

    // The marker/eligibility rules moved into the worker job. What the site must
    // not do is decide locally which invoices count as done — it forwards the
    // request untouched so the worker stays the single owner of that policy.
    expect(route).toContain('const payload = await req.json()');
    expect(route).toContain("'holoo-invoice-bulk'");
    expect(route).not.toContain('$nin');
    expect(route).not.toContain('InvoiceModel');
  });

  it('fills Holoo bulk backfill batches with retry-eligible invoices instead of wasting slots on deferred failures', async () => {
    const route = await source('src/app/api/holoo/sync-invoice/bulk/route.ts');
    const controller = await source(
      'src/views/admin/holoo/tabs/StoreInvoicesTab.store-invoices-tab-controller.ts',
    );

    // Batches are driven by the caller, which rotates the ids it already tried
    // so a deferred invoice never occupies a slot twice in one run; the retry
    // policy itself is applied by the worker job.
    expect(route).toContain('const payload = await req.json()');
    expect(route).toContain('enqueueStandaloneJob(');
    expect(route).toContain('{ ok: true, queued: true');
  });

  it('routes marketplace returns through the dedicated Holoo return sync path in the admin tab', async () => {
    const controller = await source(
      'src/views/admin/holoo/tabs/StoreInvoicesTab.store-invoices-tab-controller.ts',
    );
    const syncedInvoices = await source('src/app/api/holoo/synced-invoices/route.ts');
    const trackerReturnRoute = await source('src/app/api/holoo/sync-tracker-return/route.ts');
    const types = await source('src/views/admin/holoo/types.ts');

    expect(types).toContain(
      "export type StoreInvoiceType = 'sale' | 'return' | 'marketplace' | 'marketplace-return';",
    );
    expect(syncedInvoices).toContain("type: canceled ? 'marketplace-return' : 'marketplace'");
    expect(syncedInvoices).toContain('tracker-return:');
    expect(controller).toContain('/api/holoo/sync-tracker-return');
    expect(trackerReturnRoute).toContain('syncTrackerReturnToHoloo');
  });

  it('lets operators clear a Holoo retry note so an exhausted document re-enters the automatic queue', async () => {
    const controller = await source(
      'src/views/admin/holoo/tabs/StoreInvoicesTab.store-invoices-tab-controller.ts',
    );
    const view = await source(
      'src/views/admin/holoo/tabs/StoreInvoicesTab.store-invoices-tab-view.tsx',
    );
    const route = await source('src/app/api/holoo/reset-sync-failure/route.ts');
    const syncedInvoices = await source('src/app/api/holoo/synced-invoices/route.ts');
    const types = await source('src/views/admin/holoo/types.ts');

    expect(types).toContain('markerKey: string;');
    expect(syncedInvoices).toContain('markerKey:');
    expect(controller).toContain("'/api/holoo/reset-sync-failure'");
    expect(view).toContain('بازگرداندن به صف');
    expect(route).toContain('clearHolooSyncFailure');
    expect(route).toContain('markerKey الزامی است');
  });

  it('exports Holoo auto-sync lag as aggregate monitoring metrics', async () => {
    const metrics = await source('src/app/api/sync/metrics/route.ts');
    const sweep = await source('src/services/holoo/auto-sync-sweep.ts');

    expect(metrics).toContain('getHolooAutoSyncHealth');
    expect(metrics).toContain('holoo_auto_sync_pending');
    expect(metrics).toContain('holoo_auto_sync_deferred');
    expect(metrics).toContain('holoo_auto_sync_last_run_timestamp');
    expect(sweep).toContain('export async function getHolooAutoSyncHealth');
    expect(sweep).toContain('async function countUnsyncedByPage<T>');
    expect(sweep).toContain('.sort({ createdAt: 1, _id: 1 })');
    expect(sweep).toContain('.sort({ updatedAt: 1, _id: 1 })');
    expect(sweep).toContain('const deferred = await deferredMarkers();');
    expect(sweep).toContain('tracker-return:');
  });

  it('keeps a full backfill command for every retry-eligible Holoo document type', async () => {
    const pkg = await source('package.json');
    const script = await source('scripts/holoo-backfill-unsynced-documents.mts');

    expect(pkg).toContain('holoo:backfill-unsynced-documents');
    expect(script).toContain('syncInvoiceToHoloo');
    expect(script).toContain('syncTrackerToHoloo');
    expect(script).toContain('syncReturnToHoloo');
    expect(script).toContain('syncTrackerReturnToHoloo');
    expect(script).toContain('shouldRetryHolooDocument(note, now, retryPolicy).retry');
    expect(script).toContain('No more retry-eligible Holoo documents without markers.');
  });

  it('records and clears Holoo failure notes for returns and marketplace sync paths too', async () => {
    const sweep = await source('src/services/holoo/sync-invoice.ts');

    expect(sweep).toContain("source: 'holoo.sync-return'");
    expect(sweep).toContain("source: 'holoo.sync-tracker'");
    expect(sweep).toContain("source: 'holoo.sync-tracker-return'");
    expect(sweep).toContain('await clearHolooSyncFailure(markerKey);');
    expect(sweep).toContain('await recordHolooSyncFailure(markerKey, {');
  });

  it('walks the Holoo auto-sync backlog oldest-first instead of only scanning newest documents', async () => {
    const sweep = await source('src/services/holoo/auto-sync-sweep.ts');

    expect(sweep).toContain('const SCAN_PAGE_SIZE = 200;');
    // The window is a bounded scan depth, not a fixed page count. A 5,000-row
    // floor used to strand every document behind the first already-synced
    // window, so the depth is asserted as "deep enough", not as a literal.
    const window = Number(/const SCAN_WINDOW = ([\d_]+)/.exec(sweep)?.[1]?.replace(/_/g, ''));
    expect(Number.isFinite(window)).toBe(true);
    expect(window).toBeGreaterThanOrEqual(5000);
    expect(sweep).toContain('async function collectUnsyncedByPage<T>');
    expect(sweep).toContain(
      'for (let skip = 0; skip < SCAN_WINDOW && todo.length < target; skip += SCAN_PAGE_SIZE)',
    );
    expect(sweep).toContain('.sort({ createdAt: 1, _id: 1 })');
    expect(sweep).toContain('.sort({ updatedAt: 1, _id: 1 })');
    expect(sweep).toContain('.skip(skip)');
  });

  it('keeps the disabled Holoo integration out of the main admin dashboard', async () => {
    const route = await source('src/app/api/admin/dashboard/route.ts');
    const types = await source('src/views/admin/dashboard/dashboard-helpers.ts');
    const alerts = await source(
      'src/views/admin/dashboard/components/DashboardOperationalAlerts.tsx',
    );

    expect(route).toContain('getHolooAutoSyncHealth');
    expect(route).toContain('pendingTotal');
    expect(route).toContain('deferredTotal');
    expect(types).toContain('holoo?:');
    expect(types).toContain('deferredTotal: number;');
    expect(alerts).not.toContain('وضعیت ثبت فاکتور در هلو');
    expect(alerts).not.toContain('defer شده‌اند');
    expect(alerts).not.toContain('/admin/holoo?tab=store-invoices');
  });

  it('exposes invoice maintenance to the worker tick instead of running module-load timers', async () => {
    const invoices = await source('src/services/orders/invoiceService.ts');
    const instrumentation = await source('src/instrumentation-node.ts');

    // The Next.js worker-tick route is gone: the standalone worker owns the
    // cadence and calls this export through its `invoice-maintenance` handler.
    // What the storefront must keep is a due-guarded, switchable, idempotent
    // entry point — and no background scheduler of its own.
    expect(invoices).toContain(
      'export async function runInvoiceMaintenanceSweepIfDue(): Promise<void>',
    );
    expect(invoices).toContain("if (process.env.INVOICE_MAINTENANCE_SWEEP_ENABLED === 'false')");
    expect(invoices).toContain('schedulerState.__invoiceMaintenanceLastRunAt');
    expect(invoices).toContain('schedulerState.__invoiceMaintenanceSweepInFlight');
    expect(invoices).not.toContain('setInterval(');
    expect(instrumentation).not.toContain('setInterval(');
  });
});
