import { syncBslVendorsOrders, syncBslVendorsVariants } from '@/basalaam';
import { searchVariantsWithDisplayName } from '@/services/catalog/variantsService';
import { isDigikalaSyncEnabled, syncDgkVendorsOrders, syncDgkVendorsVariants } from '@/digikala';
import { backfillDgkOrdersToTracking } from '@/services/digikala/backfill-tracking';
import { connectMongoose } from '@/lib/mongoose';
import { InvoiceModel } from '@/models/orders/Invoice';
import { logErrorLater } from '@/observability/error-log';
import { syncInvoiceTracker } from '@/services/orders/invoiceService';
import { isInventoryAutoReconcileEnabled } from '@/services/settings/settingsService';
import { advanceWatermark, readWatermark, STOCK_PUSH_WATERMARK } from '@/services/sync/watermark';
import { syncSnpVendorsOrders, syncSnpVendorsVariants } from '@/snapp';
import { ensureTrackerIndexes, TrackerModel } from '@/tracking';
import {
  findStuckStockDecreases,
  retryStuckStockDecreases,
  processPendingMarketplaceStockPushes,
  reconcileStockDiscrepancies,
  syncLinkedVariantToServices,
  syncServiceStock,
} from '@/services/sync/service-stock';
import {
  enforceOrphanMarketplaceFailClosed,
  failCloseMarketplaceChannels,
} from '@/services/inventory/orphan-marketplace-guard';

export { default as syncLockStatus } from '@/models/sync/sync';
export { syncServicePrice, syncServiceStock } from '@/services/sync/service-stock';

function getSyncErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'sync_failed';
}

async function runSettledSyncTasks(source: string, tasks: Array<Promise<unknown>>) {
  const results = await Promise.allSettled(tasks);
  const failed = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );

  failed.forEach((result) => {
    logErrorLater({
      category: 'sync',
      source,
      error: result.reason,
      metadata: { message: getSyncErrorMessage(result.reason) },
    });
  });

  if (failed.length > 0) {
    throw new AggregateError(
      failed.map((result) => result.reason),
      `${source}_${failed.length}_service${failed.length > 1 ? 's' : ''}_failed`,
    );
  }
}

type NamedSyncTask = {
  name: string;
  task: Promise<unknown>;
};

async function runBestEffortSyncTasks(source: string, tasks: NamedSyncTask[]) {
  const results = await Promise.allSettled(tasks.map((item) => item.task));
  const failed = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );
  const succeeded = results.length - failed.length;

  failed.forEach((result) => {
    logErrorLater({
      category: 'sync',
      source,
      error: result.reason,
      metadata: { message: getSyncErrorMessage(result.reason) },
    });
  });

  const details = results.map((result, index) => ({
    service: tasks[index]?.name ?? `${index}`,
    status: result.status,
    error: result.status === 'rejected' ? getSyncErrorMessage(result.reason) : undefined,
  }));

  return {
    succeeded,
    failed: failed.length,
    details,
  };
}

export async function syncServicesVariants() {
  // Catalog refresh is independent from marketplace inventory writes. Keep
  // importing all enabled listings and repairing their links while stock push
  // is paused, otherwise connected Digikala/Snapp rows become invisible.
  const tasks = [syncBslVendorsVariants(), syncSnpVendorsVariants()];
  if (isDigikalaSyncEnabled()) tasks.unshift(syncDgkVendorsVariants());
  await runSettledSyncTasks('sync.variants.services', tasks);
}

export async function syncServicesOrders() {
  try {
    await ensureTrackerIndexes();
  } catch (err) {
    logErrorLater({
      category: 'sync',
      source: 'sync.orders.tracker-indexes',
      error: err,
    });
  }

  try {
    const backfill = await backfillDgkOrdersToTracking();
    console.log('dgk tracking pre-backfill completed', backfill);
  } catch (err) {
    logErrorLater({
      category: 'sync',
      source: 'sync.orders.dgk-tracking-pre-backfill',
      error: err,
    });
  }

  const tasks: NamedSyncTask[] = [
    { name: 'basalaam', task: syncBslVendorsOrders() },
    { name: 'snapp', task: syncSnpVendorsOrders() },
  ];
  if (isDigikalaSyncEnabled()) tasks.unshift({ name: 'digikala', task: syncDgkVendorsOrders() });
  const services = await runBestEffortSyncTasks('sync.orders.services', tasks);
  if (services.failed > 0) {
    console.warn('orders sync completed with service failures', services);
    const failedChannels = services.details
      .filter((item) => item.status === 'rejected')
      .map((item) => item.service);
    const circuitBreaker = await failCloseMarketplaceChannels(failedChannels);
    if (circuitBreaker.failed > 0) {
      logErrorLater({
        category: 'inventory',
        source: 'sync.orders.fail-closed',
        message: 'marketplace_order_sync_circuit_breaker_incomplete',
        metadata: { failedChannels, circuitBreaker },
      });
    }
  }

  try {
    const invoices = await InvoiceModel.find({ 'progress.current': 'order-finished' });

    for (let index = 0; index < invoices.length; index++) {
      const invoice = invoices[index];
      const exists = await TrackerModel.findOne({ serviceId: 'website', orderId: invoice.number });

      if (exists) continue;

      await syncInvoiceTracker(invoice);
    }
  } catch (err) {
    logErrorLater({
      category: 'sync',
      source: 'sync.orders.tracker',
      error: err,
    });
  }

  const result = { services };
  if (services.failed > 0) {
    // All independent services and the website tracker have already had their
    // chance to complete. Surface the partial failure only now so the queue
    // retries the missed channel and its failure-streak alerting remains honest;
    // successful channels are safe to revisit because order inventory writes
    // are idempotent.
    throw Object.assign(
      new AggregateError(
        services.details
          .filter((detail) => detail.status === 'rejected')
          .map((detail) => new Error(`${detail.service}: ${detail.error ?? 'sync_failed'}`)),
        `orders_sync_${services.failed}_services_failed`,
      ),
      { result },
    );
  }
  return result;
}

/** Page size and per-run ceiling for the outbound stock push. */
const STOCK_PUSH_PAGE_SIZE = 500;
const STOCK_PUSH_MAX_PAGES = 20;

export async function syncInventoryBackToServices(updated_at_from?: Date) {
  await connectMongoose();

  // Where to resume from: the EARLIER of the explicit argument and the durable
  // watermark, never just the argument.
  //
  // The follow-up push queued after every order sync passes a ~2 minute window.
  // Letting that window win meant a run could scan two minutes, succeed, and
  // then advance the cursor to now — stepping straight over whatever an earlier
  // failed or truncated run had deliberately left uncovered. That is the exact
  // "skipped forever" failure the watermark exists to prevent, reintroduced
  // through the argument. Taking the union keeps the explicit request (a caller
  // may ask for a WIDER window) while guaranteeing the cursor only ever advances
  // over ground this run actually walked. See services/sync/watermark.ts.
  const runStartedAt = new Date();
  const watermark = await readWatermark(STOCK_PUSH_WATERMARK, runStartedAt);
  const fromUpdatedDate =
    updated_at_from && updated_at_from < watermark.from ? updated_at_from : watermark.from;

  // Paginate. The old single 1000-row page silently dropped everything beyond it,
  // so a bulk edit or a busy window left marketplaces listing stale quantities.
  const variants: Array<{ variantId: string; barcode?: string; stock: number }> = [];
  let truncated = false;
  for (let page = 1; page <= STOCK_PUSH_MAX_PAGES; page += 1) {
    const { data } = await searchVariantsWithDisplayName('', page, STOCK_PUSH_PAGE_SIZE, {
      fromUpdatedDate,
    });
    for (const x of data) {
      if (!x._id) continue;
      variants.push({
        variantId: String(x._id),
        barcode: x.barcode,
        stock: Math.max(0, Number(x.inventory?.quantity ?? 0) || 0),
      });
    }
    if (data.length < STOCK_PUSH_PAGE_SIZE) break;
    if (page === STOCK_PUSH_MAX_PAGES) truncated = true;
  }

  const pushedResults = await Promise.allSettled(
    variants.map((variant) =>
      syncLinkedVariantToServices(variant.variantId, variant.barcode, { stock: variant.stock }),
    ),
  );
  const fulfilledPushes = pushedResults.filter(
    (
      result,
    ): result is PromiseFulfilledResult<Awaited<ReturnType<typeof syncLinkedVariantToServices>>> =>
      result.status === 'fulfilled',
  );
  const rejectedPushes = pushedResults.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );
  const pushed = {
    attempted: pushedResults.length,
    succeeded: fulfilledPushes.filter(
      (result) => result.value.attempted > 0 && result.value.failed === 0,
    ).length,
    failed:
      rejectedPushes.length + fulfilledPushes.filter((result) => result.value.failed > 0).length,
    skipped: fulfilledPushes.filter((result) => result.value.attempted === 0).length,
    serviceRequests: fulfilledPushes.reduce((sum, result) => sum + result.value.attempted, 0),
    serviceSucceeded: fulfilledPushes.reduce((sum, result) => sum + result.value.succeeded, 0),
    serviceFailed: fulfilledPushes.reduce((sum, result) => sum + result.value.failed, 0),
    errors: Array.from(
      new Set(
        [
          ...rejectedPushes.map((result) => getSyncErrorMessage(result.reason)),
          ...fulfilledPushes.flatMap((result) => result.value.errors),
        ].filter(Boolean),
      ),
    ).slice(0, 8),
  };

  // Observe standing discrepancies that fall outside the recent-update window
  // (drift from orders, earlier failed pushes, marketplace-side edits). This
  // worker sweep is read-only; an operator must explicitly apply a reviewed
  // repair command before any provider-side value is overwritten.
  let queuedStockPushes = { attempted: 0, succeeded: 0, failed: 0, errors: [] as string[] };
  try {
    queuedStockPushes = await processPendingMarketplaceStockPushes(100);
  } catch (err) {
    logErrorLater({ category: 'sync', source: 'sync.stock.outbox', error: err });
  }

  let reconciled = { observed: 0, attempted: 0, succeeded: 0, failed: 0, errors: [] as string[] };
  try {
    if (await isInventoryAutoReconcileEnabled()) {
      // Drain a bounded number of discrepancy batches in this run. A single
      // batch left large catalogs stale until the next scheduler tick; the
      // progress guard prevents a broken marketplace from creating a hot loop.
      for (let round = 0; round < 3; round += 1) {
        const batch = await reconcileStockDiscrepancies(250);
        reconciled = {
          observed: reconciled.observed + (batch.observed ?? 0),
          attempted: reconciled.attempted + batch.attempted,
          succeeded: reconciled.succeeded + batch.succeeded,
          failed: reconciled.failed + batch.failed,
          errors: Array.from(new Set([...reconciled.errors, ...batch.errors])).slice(0, 8),
        };
        if (batch.attempted === 0 || batch.succeeded === 0) break;
      }
      if (reconciled.observed > 0) {
        logErrorLater({
          level: 'info',
          category: 'sync',
          source: 'sync.stock.reconcile.observe',
          message: 'اختلاف موجودی مارکت‌پلیس فقط مشاهده و گزارش شد؛ اصلاح خودکار انجام نشد.',
          metadata: { observed: reconciled.observed, mutationMode: 'observe' },
        });
      }
    }
  } catch (err) {
    logErrorLater({ category: 'sync', source: 'sync.stock.reconcile', error: err });
  }

  // Only move the cursor when the whole window really landed. Advancing past a
  // failed or truncated run is exactly how stale quantities used to become
  // permanent: the range was marked done and never revisited.
  const cleanRun = pushed.failed === 0 && !truncated;
  if (cleanRun) {
    await advanceWatermark(STOCK_PUSH_WATERMARK, watermark.until);
  }

  // Keep this as an observation pass only. A marketplace that keeps refusing a
  // decrease is risky, but the scheduler must not turn that provider failure into
  // a local variant lock, a forced zero, or another provider-side mutation.
  let failClosed = { stuck: 0, frozen: 0, observed: 0 };
  try {
    const stuck = await findStuckStockDecreases();
    if (stuck.length > 0) {
      const report = await retryStuckStockDecreases(stuck);
      failClosed = { stuck: stuck.length, frozen: report.frozen, observed: report.observed };
      logErrorLater({
        level: 'info',
        category: 'sync',
        source: 'sync.stock.risk-observe',
        message: 'کاهش موجودی مارکت‌پلیس گیر کرده است؛ فقط گزارش شد و اصلاح خودکار انجام نشد.',
        metadata: { ...failClosed, mutationMode: report.mutationMode },
      });
    }
  } catch (err) {
    logErrorLater({ category: 'sync', source: 'sync.stock.risk-retry', error: err });
  }

  let orphanFailClosed = { found: 0, zeroed: 0, failed: 0, errors: [] as string[] };
  try {
    orphanFailClosed = await enforceOrphanMarketplaceFailClosed();
  } catch (err) {
    logErrorLater({ category: 'sync', source: 'sync.stock.orphan-fail-closed', error: err });
    orphanFailClosed.failed = 1;
    orphanFailClosed.errors = [getSyncErrorMessage(err)];
  }

  const result = {
    pushedVariants: variants.length,
    pushed,
    queuedStockPushes,
    reconciled,
    failClosed,
    orphanFailClosed,
    watermarkFrom: fromUpdatedDate.toISOString(),
    watermarkAdvanced: cleanRun,
    truncated,
  };

  // Surface it as a job failure so the existing failure-streak alerting fires.
  // Thrown last, after every side effect above has been committed, so raising the
  // alarm never costs us the work the run actually completed.
  if (failClosed.stuck > 0 || orphanFailClosed.failed > 0) {
    const error = Object.assign(
      new Error(
        `stock_push_stuck_decreases: ${failClosed.stuck} variant(s) still listed above real stock (${failClosed.frozen} frozen)`,
      ),
      { result },
    );
    throw error;
  }

  return result;
}
