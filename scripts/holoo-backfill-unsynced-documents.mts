/**
 * Backfill every retry-eligible Holoo document type in oldest-first order:
 * site sales, marketplace sales, site returns, marketplace returns.
 *
 *   APPLY=1 npm run holoo:backfill-unsynced-documents
 *
 * The script skips documents whose retry note is still deferred/exhausted, so
 * one stuck document does not waste the whole batch.
 */
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import { connectMongoose } from '@/lib/mongoose';
import { InvoiceModel } from '@/models/orders/Invoice';
import ServiceInfoModel from '@/models/settings/serviceInfo';
import { TrackerModel } from '@/tracking';
import {
  getHolooSyncFailureNotes,
  holooRetryPolicy,
  shouldRetryHolooDocument,
} from '@/services/holoo/sync-failure-note';
import {
  syncInvoiceToHoloo,
  syncReturnToHoloo,
  syncTrackerReturnToHoloo,
  syncTrackerToHoloo,
} from '@/services/holoo/sync-invoice';

const ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
try {
  for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }
} catch {
  /* env file optional if vars already exist */
}

const APPLY = process.env.APPLY === '1' || process.argv.includes('--apply');
const BATCH = Math.max(1, Math.min(100, Number(process.env.BATCH || 25) || 25));
const DOC_DELAY_MS = Math.max(0, Number(process.env.DOC_DELAY_MS || 1500) || 1500);
const ROUND_DELAY_MS = Math.max(0, Number(process.env.ROUND_DELAY_MS || 15000) || 15000);
const MAX_ROUNDS = Math.max(1, Number(process.env.MAX_ROUNDS || 10000) || 10000);
const SCAN_PAGE_SIZE = 200;
const SCAN_WINDOW = 5000;

type Job = {
  id: string;
  markerKey: string;
  label: string;
  run: (id: string) => Promise<{ ok: boolean; erpcode?: string; skipped?: string }>;
};

async function existingMarkers(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await ServiceInfoModel.find(
    { service: 'holoo', vendorId: HOLOO_CONNECTION_ID, id: { $in: ids } },
    { id: 1 },
  )
    .lean()
    .exec();
  return new Set(rows.map((row) => String((row as { id?: string }).id ?? '')));
}

async function collectPending<T>(input: {
  fetchPage: (skip: number, limit: number) => Promise<T[]>;
  markerKey: (row: T) => string;
  toJob: (row: T) => Job;
  limit: number;
}): Promise<Job[]> {
  const notes = await getHolooSyncFailureNotes();
  const retryPolicy = holooRetryPolicy();
  const now = Date.now();
  const jobs: Job[] = [];

  for (let skip = 0; skip < SCAN_WINDOW && jobs.length < input.limit; skip += SCAN_PAGE_SIZE) {
    const page = await input.fetchPage(skip, Math.min(SCAN_PAGE_SIZE, SCAN_WINDOW - skip));
    if (!page.length) break;
    const keys = page.map((row) => input.markerKey(row));
    const have = await existingMarkers(keys);
    for (const row of page) {
      const markerKey = input.markerKey(row);
      if (have.has(markerKey)) continue;
      const note = notes.get(markerKey);
      if (!shouldRetryHolooDocument(note, now, retryPolicy).retry) continue;
      jobs.push(input.toJob(row));
      if (jobs.length >= input.limit) break;
    }
    if (page.length < SCAN_PAGE_SIZE) break;
  }

  return jobs;
}

async function loadBatch(limit: number): Promise<Job[]> {
  const trackerMarkerKey = (row: {
    serviceId?: string;
    vendorId?: string;
    orderId?: string;
    _id?: unknown;
  }) => `tracker:${row.serviceId}:${String(row.vendorId || '-')}:${String(row.orderId || row._id)}`;
  const trackerReturnMarkerKey = (row: {
    serviceId?: string;
    vendorId?: string;
    orderId?: string;
    _id?: unknown;
  }) =>
    `tracker-return:${row.serviceId}:${String(row.vendorId || '-')}:${String(row.orderId || row._id)}`;

  const [sales, trackers, returns, trackerReturns] = await Promise.all([
    collectPending({
      limit,
      fetchPage: (skip, pageLimit) =>
        InvoiceModel.find({ status: 'paid' })
          .sort({ createdAt: 1, _id: 1 })
          .skip(skip)
          .limit(pageLimit)
          .select('_id number')
          .lean()
          .exec(),
      markerKey: (row) => `invoice:${String((row as { number?: string }).number ?? '')}`,
      toJob: (row) => ({
        id: String((row as { _id: unknown })._id),
        markerKey: `invoice:${String((row as { number?: string }).number ?? '')}`,
        label: `sale ${String((row as { number?: string }).number ?? '')}`,
        run: syncInvoiceToHoloo,
      }),
    }),
    collectPending({
      limit,
      fetchPage: (skip, pageLimit) =>
        TrackerModel.find({ serviceId: { $in: ['dgk', 'basalaam', 'snapp'] } })
          .sort({ createdAt: 1, _id: 1 })
          .skip(skip)
          .limit(pageLimit)
          .select('_id serviceId vendorId orderId')
          .lean()
          .exec(),
      markerKey: (row) => trackerMarkerKey(row as never),
      toJob: (row) => ({
        id: String((row as { _id: unknown })._id),
        markerKey: trackerMarkerKey(row as never),
        label: `marketplace ${String((row as { orderId?: string; _id?: unknown }).orderId ?? (row as { _id?: unknown })._id ?? '')}`,
        run: syncTrackerToHoloo,
      }),
    }),
    collectPending({
      limit,
      fetchPage: (skip, pageLimit) =>
        InvoiceModel.find({ status: { $in: ['canceled', 'refunded'] } })
          .sort({ updatedAt: 1, _id: 1 })
          .skip(skip)
          .limit(pageLimit)
          .select('_id number')
          .lean()
          .exec(),
      markerKey: (row) => `return:${String((row as { number?: string }).number ?? '')}`,
      toJob: (row) => ({
        id: String((row as { _id: unknown })._id),
        markerKey: `return:${String((row as { number?: string }).number ?? '')}`,
        label: `return ${String((row as { number?: string }).number ?? '')}`,
        run: syncReturnToHoloo,
      }),
    }),
    collectPending({
      limit,
      fetchPage: (skip, pageLimit) =>
        TrackerModel.find({
          serviceId: { $in: ['dgk', 'basalaam', 'snapp'] },
          orderStatus: {
            $in: ['canceled', 'cancelled', 'refunded', 'returned', 'CANCELED', 'REFUNDED'],
          },
        })
          .sort({ updatedAt: 1, _id: 1 })
          .skip(skip)
          .limit(pageLimit)
          .select('_id serviceId vendorId orderId')
          .lean()
          .exec(),
      markerKey: (row) => trackerReturnMarkerKey(row as never),
      toJob: (row) => ({
        id: String((row as { _id: unknown })._id),
        markerKey: trackerReturnMarkerKey(row as never),
        label: `marketplace-return ${String((row as { orderId?: string; _id?: unknown }).orderId ?? (row as { _id?: unknown })._id ?? '')}`,
        run: syncTrackerReturnToHoloo,
      }),
    }),
  ]);

  return [...sales, ...trackers, ...returns, ...trackerReturns]
    .sort((a, b) => a.label.localeCompare(b.label, 'fa'))
    .slice(0, limit);
}

async function main() {
  await connectMongoose();

  const firstBatch = await loadBatch(BATCH);
  if (!APPLY) {
    console.log(`DRY-RUN: ${firstBatch.length} retry-eligible Holoo document(s) in first batch.`);
    console.log('Re-run with APPLY=1 to post them to Holoo.');
    process.exit(0);
  }

  let posted = 0;
  let skipped = 0;
  let failed = 0;

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    const batch = await loadBatch(BATCH);
    if (!batch.length) {
      console.log('No more retry-eligible Holoo documents without markers.');
      break;
    }

    console.log(`round ${round}: processing ${batch.length} Holoo document(s)`);
    for (const job of batch) {
      try {
        const result = await job.run(job.id);
        if (result.ok) {
          posted += 1;
          console.log(`  OK ${job.label} ${result.erpcode || ''}`.trim());
        } else {
          skipped += 1;
          console.log(`  SKIP ${job.label}: ${result.skipped || 'not_synced'}`);
        }
      } catch (error) {
        failed += 1;
        console.log(
          `  FAIL ${job.label}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      if (DOC_DELAY_MS > 0) await delay(DOC_DELAY_MS);
    }

    console.log(`progress: posted=${posted}, skipped=${skipped}, failed=${failed}`);
    if (ROUND_DELAY_MS > 0) await delay(ROUND_DELAY_MS);
  }

  console.log(`DONE posted=${posted}, skipped=${skipped}, failed=${failed}`);
  process.exit(0);
}

main().catch((error) => {
  console.error('FATAL', error);
  process.exit(1);
});
