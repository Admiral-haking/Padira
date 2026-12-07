import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { InvoiceModel } from '@/models/orders/Invoice';
import ServiceInfoModel from '@/models/settings/serviceInfo';
import { TrackerModel } from '@/tracking';

import {
  getHolooSyncFailureNotes,
  holooRetryPolicy,
  shouldRetryHolooDocument,
} from '@/services/holoo/sync-failure-note';
import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import {
  isHolooAutoSyncEnabled,
  syncInvoiceToHoloo,
  syncReturnToHoloo,
  syncTrackerToHoloo,
  syncTrackerReturnToHoloo,
} from './sync-invoice';
import { getSchedulerConfig } from '@/services/settings/settingsService';

/**
 * Background catch-up sweep that pushes still-unsynced documents to Holoo a few
 * at a time, so "everything transfers automatically" without a storm.
 *
 * Design constraints that keep it safe:
 *  - Enabled whenever Holoo is configured and HOLOO_AUTO_SYNC is not "false"
 *    (and the worker-only DISABLE_BACKGROUND_JOBS guard allows background work).
 *  - Bounded per run, but never blind to older backlog: selection is oldest-
 *    first and scans deep enough that forgotten invoices/orders eventually
 *    surface instead of being starved behind the newest 120 documents forever.
 *  - Idempotent: relies on the existing dedup markers (`invoice:<n>` /
 *    `tracker:<service>:<orderId>`); already-synced docs are skipped.
 *  - Error-isolated: one failure never aborts the rest.
 */

const SWEEP_INTERVAL_MS = 2 * 60 * 1000; // scheduler poll fallback
const BATCH = 25; // per type, per run
const SCAN_PAGE_SIZE = 200;
// A 5,000-row ceiling stranded every document behind an already-synced first
// window. Keep the scan bounded for worker health but large enough for a real
// historic migration; selection remains oldest-first and marker-aware.
const SCAN_WINDOW = 100_000; // max docs to inspect when walking a backlog

type SchedulerState = typeof globalThis & {
  __holooAutoSweepLastRun?: number;
};
const schedulerState = globalThis as SchedulerState;

/** Marker ids that already exist among the given candidate ids. */
/**
 * Documents whose recent failures mean they should sit this batch out. Keeping
 * them out of the batch is the whole point of the retry policy: one document
 * Holoo keeps rejecting must not occupy a slot every sweep forever.
 */
async function deferredMarkers(): Promise<Set<string>> {
  const notes = await getHolooSyncFailureNotes();
  if (!notes.size) return new Set();
  const now = Date.now();
  const policy = holooRetryPolicy();
  const deferred = new Set<string>();
  for (const [markerKey, note] of notes) {
    if (!shouldRetryHolooDocument(note, now, policy).retry) deferred.add(markerKey);
  }
  return deferred;
}

async function existingMarkers(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await ServiceInfoModel.find(
    { service: 'holoo', vendorId: HOLOO_CONNECTION_ID, id: { $in: ids } },
    { id: 1 },
  ).lean();
  return new Set(rows.map((r) => String((r as { id?: string }).id)));
}

/**
 * Of the given marker ids, the ones that record a document Holoo actually
 * accepted. A bare marker row is not enough here: `skipped` markers carry no
 * ErpCode, and a return can only reverse a sale that really posted.
 */
async function postedMarkers(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await ServiceInfoModel.find(
    { service: 'holoo', vendorId: HOLOO_CONNECTION_ID, id: { $in: ids } },
    { id: 1, data: 1 },
  ).lean();
  const posted = new Set<string>();
  for (const row of rows) {
    const data = (row as { data?: { erpcode?: unknown } }).data;
    if (data?.erpcode) posted.add(String((row as { id?: string }).id));
  }
  return posted;
}

/**
 * `priorMarkerKey` gates a document on another one having posted first. Returns
 * use it: `syncReturnToHoloo` refuses with `no_prior_sale` when the sale never
 * reached Holoo, and since that path writes no marker and no note, those rows
 * came back as "pending" on every single sweep and filled the batch forever.
 * They are not pending — there is nothing to send until the sale posts.
 */
async function collectUnsyncedByPage<T>(input: {
  fetchPage: (skip: number, limit: number) => Promise<T[]>;
  markerKey: (row: T) => string;
  priorMarkerKey?: (row: T) => string;
  batch?: number;
}): Promise<T[]> {
  const target = Math.max(1, input.batch ?? BATCH);
  const deferred = await deferredMarkers();
  const todo: T[] = [];

  for (let skip = 0; skip < SCAN_WINDOW && todo.length < target; skip += SCAN_PAGE_SIZE) {
    const page = await input.fetchPage(skip, Math.min(SCAN_PAGE_SIZE, SCAN_WINDOW - skip));
    if (!page.length) break;
    const keys = page.map((row) => input.markerKey(row));
    const have = await existingMarkers(keys);
    const priorKey = input.priorMarkerKey;
    const posted = priorKey ? await postedMarkers(page.map(priorKey)) : null;
    for (const row of page) {
      const key = input.markerKey(row);
      if (have.has(key) || deferred.has(key)) continue;
      if (posted && !posted.has(priorKey!(row))) continue;
      todo.push(row);
      if (todo.length >= target) break;
    }
    if (page.length < SCAN_PAGE_SIZE) break;
  }

  return todo;
}

async function countUnsyncedByPage<T>(input: {
  fetchPage: (skip: number, limit: number) => Promise<T[]>;
  markerKey: (row: T) => string;
  priorMarkerKey?: (row: T) => string;
}): Promise<{ pending: number; deferred: number }> {
  const deferred = await deferredMarkers();
  let pending = 0;
  let deferredCount = 0;

  for (let skip = 0; skip < SCAN_WINDOW; skip += SCAN_PAGE_SIZE) {
    const page = await input.fetchPage(skip, Math.min(SCAN_PAGE_SIZE, SCAN_WINDOW - skip));
    if (!page.length) break;
    const keys = page.map((row) => input.markerKey(row));
    const have = await existingMarkers(keys);
    const priorKey = input.priorMarkerKey;
    const posted = priorKey ? await postedMarkers(page.map(priorKey)) : null;
    for (const row of page) {
      const key = input.markerKey(row);
      if (have.has(key)) continue;
      if (posted && !posted.has(priorKey!(row))) continue;
      if (deferred.has(key)) deferredCount += 1;
      else pending += 1;
    }
    if (page.length < SCAN_PAGE_SIZE) break;
  }

  return { pending, deferred: deferredCount };
}

/** Sync up to BATCH recent paid site invoices that have no Holoo marker yet. */
async function sweepSiteInvoices(): Promise<{ attempted: number; ok: number }> {
  const todo = await collectUnsyncedByPage({
    fetchPage: (skip, limit) =>
      InvoiceModel.find({ status: 'paid' })
        .sort({ createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .select('_id number')
        .lean(),
    markerKey: (row) => `invoice:${String((row as { number?: string }).number ?? '')}`,
  });

  let ok = 0;
  for (const inv of todo) {
    try {
      const res = await syncInvoiceToHoloo(String((inv as { _id: unknown })._id));
      if (res.ok) ok++;
    } catch {
      /* error-isolated; logged inside the sync fn */
    }
  }
  return { attempted: todo.length, ok };
}

/** Sync up to BATCH recent marketplace trackers that have no Holoo marker yet. */
async function sweepTrackers(): Promise<{ attempted: number; ok: number }> {
  const idOf = (t: { serviceId?: string; vendorId?: string; orderId?: string; _id?: unknown }) =>
    `tracker:${t.serviceId}:${String(t.vendorId || '-')}:${String(t.orderId || t._id)}`;
  const todo = await collectUnsyncedByPage({
    fetchPage: (skip, limit) =>
      TrackerModel.find({ serviceId: { $in: ['dgk', 'basalaam', 'snapp'] } })
        .sort({ createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .select('_id serviceId vendorId orderId')
        .lean(),
    markerKey: (row) => idOf(row as never),
  });

  let ok = 0;
  for (const t of todo) {
    try {
      const res = await syncTrackerToHoloo(String((t as { _id: unknown })._id));
      if (res.ok) ok++;
    } catch {
      /* error-isolated */
    }
  }
  return { attempted: todo.length, ok };
}

/** Post returns for canceled/refunded SITE invoices not yet reversed in Holoo. */
async function sweepSiteReturns(): Promise<{ attempted: number; ok: number }> {
  const todo = await collectUnsyncedByPage({
    fetchPage: (skip, limit) =>
      InvoiceModel.find({ status: { $in: ['canceled', 'refunded'] } })
        .sort({ updatedAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .select('_id number')
        .lean(),
    markerKey: (row) => `return:${String((row as { number?: string }).number ?? '')}`,
    // Only invoices whose sale actually posted can be reversed; the rest would
    // come back as no_prior_sale every run and starve the real ones out.
    priorMarkerKey: (row) => `invoice:${String((row as { number?: string }).number ?? '')}`,
  });

  let ok = 0;
  for (const inv of todo) {
    try {
      const res = await syncReturnToHoloo(String((inv as { _id: unknown })._id));
      if (res.ok) ok++;
    } catch {
      /* error-isolated */
    }
  }
  return { attempted: todo.length, ok };
}

/** Post returns for canceled/refunded MARKETPLACE orders not yet reversed. */
async function sweepTrackerReturns(): Promise<{ attempted: number; ok: number }> {
  const idOf = (t: { serviceId?: string; vendorId?: string; orderId?: string; _id?: unknown }) =>
    `tracker-return:${t.serviceId}:${String(t.vendorId || '-')}:${String(t.orderId || t._id)}`;
  const saleIdOf = (t: {
    serviceId?: string;
    vendorId?: string;
    orderId?: string;
    _id?: unknown;
  }) => `tracker:${t.serviceId}:${String(t.vendorId || '-')}:${String(t.orderId || t._id)}`;
  const todo = await collectUnsyncedByPage({
    fetchPage: (skip, limit) =>
      TrackerModel.find({
        serviceId: { $in: ['dgk', 'basalaam', 'snapp'] },
        orderStatus: {
          $in: ['canceled', 'cancelled', 'refunded', 'returned', 'CANCELED', 'REFUNDED'],
        },
      })
        .sort({ updatedAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .select('_id serviceId vendorId orderId')
        .lean(),
    markerKey: (row) => idOf(row as never),
    priorMarkerKey: (row) => saleIdOf(row as never),
  });

  let ok = 0;
  for (const t of todo) {
    try {
      const res = await syncTrackerReturnToHoloo(String((t as { _id: unknown })._id));
      if (res.ok) ok++;
    } catch {
      /* error-isolated */
    }
  }
  return { attempted: todo.length, ok };
}

let sweepRunning = false;

export type HolooAutoSyncHealth = {
  enabled: boolean;
  running: boolean;
  scanWindow: number;
  batchSize: number;
  lastRunAt: number | null;
  pending: {
    invoices: number;
    trackers: number;
    invoiceReturns: number;
    trackerReturns: number;
  };
  deferred: {
    invoices: number;
    trackers: number;
    invoiceReturns: number;
    trackerReturns: number;
  };
};

export async function getHolooAutoSyncHealth(): Promise<HolooAutoSyncHealth> {
  await connectMongoose();
  const trackerIdOf = (t: {
    serviceId?: string;
    vendorId?: string;
    orderId?: string;
    _id?: unknown;
  }) => `tracker:${t.serviceId}:${String(t.vendorId || '-')}:${String(t.orderId || t._id)}`;
  const trackerReturnIdOf = (t: {
    serviceId?: string;
    vendorId?: string;
    orderId?: string;
    _id?: unknown;
  }) => `tracker-return:${t.serviceId}:${String(t.vendorId || '-')}:${String(t.orderId || t._id)}`;
  const [invoices, trackers, invoiceReturns, trackerReturns] = await Promise.all([
    countUnsyncedByPage({
      fetchPage: (skip, limit) =>
        InvoiceModel.find({ status: 'paid' })
          .sort({ createdAt: 1, _id: 1 })
          .skip(skip)
          .limit(limit)
          .select('number')
          .lean(),
      markerKey: (row) => `invoice:${String((row as { number?: string }).number ?? '')}`,
    }),
    countUnsyncedByPage({
      fetchPage: (skip, limit) =>
        TrackerModel.find({ serviceId: { $in: ['dgk', 'basalaam', 'snapp'] } })
          .sort({ createdAt: 1, _id: 1 })
          .skip(skip)
          .limit(limit)
          .select('_id serviceId vendorId orderId')
          .lean(),
      markerKey: (row) => trackerIdOf(row as never),
    }),
    countUnsyncedByPage({
      fetchPage: (skip, limit) =>
        InvoiceModel.find({ status: { $in: ['canceled', 'refunded'] } })
          .sort({ updatedAt: 1, _id: 1 })
          .skip(skip)
          .limit(limit)
          .select('number')
          .lean(),
      markerKey: (row) => `return:${String((row as { number?: string }).number ?? '')}`,
      priorMarkerKey: (row) => `invoice:${String((row as { number?: string }).number ?? '')}`,
    }),
    countUnsyncedByPage({
      fetchPage: (skip, limit) =>
        TrackerModel.find({
          serviceId: { $in: ['dgk', 'basalaam', 'snapp'] },
          orderStatus: {
            $in: ['canceled', 'cancelled', 'refunded', 'returned', 'CANCELED', 'REFUNDED'],
          },
        })
          .sort({ updatedAt: 1, _id: 1 })
          .skip(skip)
          .limit(limit)
          .select('_id serviceId vendorId orderId')
          .lean(),
      markerKey: (row) => trackerReturnIdOf(row as never),
      priorMarkerKey: (row) => trackerIdOf(row as never),
    }),
  ]);

  return {
    enabled: isHolooAutoSyncEnabled(),
    running: sweepRunning,
    scanWindow: SCAN_WINDOW,
    batchSize: BATCH,
    lastRunAt: schedulerState.__holooAutoSweepLastRun ?? null,
    pending: {
      invoices: invoices.pending,
      trackers: trackers.pending,
      invoiceReturns: invoiceReturns.pending,
      trackerReturns: trackerReturns.pending,
    },
    deferred: {
      invoices: invoices.deferred,
      trackers: trackers.deferred,
      invoiceReturns: invoiceReturns.deferred,
      trackerReturns: trackerReturns.deferred,
    },
  };
}

export async function runHolooAutoSyncSweep(): Promise<void> {
  if (!isHolooAutoSyncEnabled()) return;
  if (sweepRunning) return; // never overlap runs
  sweepRunning = true;
  try {
    await connectMongoose();
    const inv = await sweepSiteInvoices();
    const trk = await sweepTrackers();
    const invRet = await sweepSiteReturns();
    const trkRet = await sweepTrackerReturns();
    if (inv.attempted || trk.attempted || invRet.attempted || trkRet.attempted) {
      logErrorLater({
        level: 'info',
        category: 'system',
        source: 'holoo.auto-sweep',
        message: 'holoo_auto_sweep_run',
        metadata: { invoices: inv, trackers: trk, invoiceReturns: invRet, trackerReturns: trkRet },
      });
    }
  } finally {
    sweepRunning = false;
  }

  // Measured after the sweep, so the number reflects what this run could not
  // clear rather than the backlog it was about to work through.
  try {
    const { reportHolooBacklog } = await import('@/services/holoo/backlog-alert');
    reportHolooBacklog(await getHolooAutoSyncHealth());
  } catch (error) {
    logErrorLater({
      category: 'holoo',
      source: 'holoo.auto-sweep.backlog-alert',
      error,
    });
  }
}

/**
 * Throttled entry point for callers that fire far more often than the sweep
 * needs to run (e.g. the 5s worker tick). Runs the sweep at most once per
 * SWEEP_INTERVAL_MS regardless of how often it is called. Safe no-op unless
 * Holoo auto-sync is enabled. This is the reliable driver in production: the
 * The standalone worker calls this entry point from its durable scheduler.
 */
export async function runHolooAutoSyncSweepIfDue(): Promise<void> {
  if (!isHolooAutoSyncEnabled()) return;
  const config = await getSchedulerConfig();
  const intervalMs = config.holooAutoSweepPeriodMinutes * 60_000;
  const now = Date.now();
  const last = schedulerState.__holooAutoSweepLastRun ?? 0;
  if (now - last < intervalMs) return;
  // Reserve the slot before awaiting so overlapping ticks don't both start.
  schedulerState.__holooAutoSweepLastRun = now;
  await runHolooAutoSyncSweep();
}
