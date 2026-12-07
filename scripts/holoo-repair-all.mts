/**
 * One-stop Holoo repair: bring products and every unsynced document up to date,
 * oldest-first, in bounded groups with a pause between them.
 *
 *   npm run holoo:repair-all              # dry run — reports, changes nothing
 *   APPLY=1 npm run holoo:repair-all      # actually posts to Holoo
 *
 * Runs three phases in order, because each one feeds the next:
 *
 *   1. reset  — clear stale retry notes. Documents that gave up while the token
 *               bug was live (8 consecutive "Invalid Token" failures) are
 *               permanently deferred; without this they stay invisible to every
 *               retry path, including phase 3.
 *   2. products — ensure every barcoded variant exists in Holoo. Invoice lines
 *               resolve against these, so a missing product turns into a
 *               `missing_products` skip in phase 3.
 *   3. documents — site sales, marketplace sales, then the returns that reverse
 *               them, oldest-first.
 *
 * Tunables (env): BATCH, DOC_DELAY_MS, ROUND_DELAY_MS, MAX_ROUNDS,
 * PRODUCT_CHUNK, PRODUCT_DELAY_MS, RESET (all|exhausted|none), PHASES.
 */
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import { batchSyncProductsToHoloo } from '@/holoo';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';
import { InvoiceModel } from '@/models/orders/Invoice';
import ServiceInfoModel from '@/models/settings/serviceInfo';
import { TrackerModel } from '@/tracking';
import { holooVariantName } from '@/services/holoo/variant-name';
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

// ── env, without echoing any value ───────────────────────────────────────────
for (const file of [process.env.HOLOO_ENV_FILE || '.env.production', '.env']) {
  try {
    for (const line of readFileSync(file, 'utf8').split('\n')) {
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
    /* env file optional if the vars are already exported */
  }
}

const APPLY = process.env.APPLY === '1' || process.argv.includes('--apply');
const RESET = (process.env.RESET || 'all').toLowerCase();
const PHASES = (process.env.PHASES || 'reset,products,documents')
  .split(',')
  .map((p) => p.trim().toLowerCase())
  .filter(Boolean);

const num = (key: string, fallback: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number(process.env[key] || fallback) || fallback));

const BATCH = num('BATCH', 25, 1, 100);
const DOC_DELAY_MS = num('DOC_DELAY_MS', 1500, 0, 60_000);
const ROUND_DELAY_MS = num('ROUND_DELAY_MS', 15_000, 0, 600_000);
const MAX_ROUNDS = num('MAX_ROUNDS', 10_000, 1, 100_000);
const PRODUCT_CHUNK = num('PRODUCT_CHUNK', 50, 1, 200);
const PRODUCT_DELAY_MS = num('PRODUCT_DELAY_MS', 2000, 0, 60_000);

const SCAN_PAGE_SIZE = 200;
const SCAN_WINDOW = 20_000;
const NOTE_PREFIX = 'sync-error:';

const stamp = () => new Date().toISOString().slice(11, 19);
const log = (message: string) => console.log(`[${stamp()}] ${message}`);

// ── phase 1: retry notes ─────────────────────────────────────────────────────

async function phaseReset(): Promise<void> {
  if (RESET === 'none') {
    log('reset: skipped (RESET=none)');
    return;
  }

  const notes = await getHolooSyncFailureNotes();
  const policy = holooRetryPolicy();
  const now = Date.now();
  const targets: string[] = [];

  for (const [markerKey, note] of notes) {
    const exhausted = shouldRetryHolooDocument(note, now, policy).reason === 'exhausted';
    if (RESET === 'exhausted' && !exhausted) continue;
    targets.push(markerKey);
  }

  log(`reset: ${targets.length} retry note(s) match RESET=${RESET} (of ${notes.size} total)`);
  if (!targets.length) return;
  if (!APPLY) {
    log(`reset: DRY-RUN, would clear e.g. ${targets.slice(0, 5).join(', ')}`);
    return;
  }

  const result = await ServiceInfoModel.deleteMany({
    service: 'holoo',
    vendorId: HOLOO_CONNECTION_ID,
    id: { $in: targets.map((key) => `${NOTE_PREFIX}${key}`) },
  }).exec();
  log(`reset: cleared ${result.deletedCount ?? 0} note(s); those documents retry again`);
}

// ── phase 2: products ────────────────────────────────────────────────────────

async function phaseProducts(): Promise<void> {
  const products = await ProductModel.find(
    { 'variants.barcode': { $exists: true, $ne: '' } },
    {
      title: 1,
      status: 1,
      'variants.barcode': 1,
      'variants.sku': 1,
      'variants.price': 1,
      'variants.attributeValues': 1,
    },
  ).lean();

  const items: Array<{ ref: string; barcode: string; name: string; sellprice: number }> = [];
  const seen = new Set<string>();
  for (const product of products as any[]) {
    for (const variant of product.variants ?? []) {
      const barcode = String(variant?.barcode ?? '').trim();
      if (!barcode || seen.has(barcode)) continue;
      seen.add(barcode);
      items.push({
        ref: String(variant?.sku ?? barcode),
        barcode,
        name: holooVariantName(String(product?.title ?? ''), variant),
        // تومان → ریال
        sellprice: Math.round((Number(variant?.price?.amount ?? 0) || 0) * 10),
      });
    }
  }

  log(`products: ${items.length} distinct barcode(s) to ensure in Holoo`);
  if (!APPLY) {
    log(`products: DRY-RUN, would push in ${Math.ceil(items.length / PRODUCT_CHUNK)} chunk(s)`);
    return;
  }

  let created = 0;
  let updated = 0;
  let failed = 0;
  const reasons: Record<string, number> = {};

  for (let i = 0; i < items.length; i += PRODUCT_CHUNK) {
    const report: any = await batchSyncProductsToHoloo(items.slice(i, i + PRODUCT_CHUNK) as any);
    for (const result of report.results ?? []) {
      if (!result.ok) {
        failed += 1;
        const reason = String(result.reason || 'unknown');
        reasons[reason] = (reasons[reason] || 0) + 1;
      } else if (result.action === 'created') created += 1;
      else updated += 1;
    }
    log(
      `products: ${Math.min(i + PRODUCT_CHUNK, items.length)}/${items.length} — ` +
        `created ${created}, updated ${updated}, failed ${failed}`,
    );
    if (PRODUCT_DELAY_MS > 0 && i + PRODUCT_CHUNK < items.length) await delay(PRODUCT_DELAY_MS);
  }

  log(`products: DONE created=${created} updated=${updated} failed=${failed}`);
  if (failed) log(`products: failure reasons ${JSON.stringify(reasons)}`);
}

// ── phase 3: documents ───────────────────────────────────────────────────────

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

/** Marker ids among these that Holoo actually accepted (a return needs one). */
async function postedMarkers(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await ServiceInfoModel.find(
    { service: 'holoo', vendorId: HOLOO_CONNECTION_ID, id: { $in: ids } },
    { id: 1, data: 1 },
  )
    .lean()
    .exec();
  const posted = new Set<string>();
  for (const row of rows) {
    if ((row as { data?: { erpcode?: unknown } }).data?.erpcode) {
      posted.add(String((row as { id?: string }).id ?? ''));
    }
  }
  return posted;
}

async function collectPending<T>(input: {
  fetchPage: (skip: number, limit: number) => Promise<T[]>;
  markerKey: (row: T) => string;
  priorMarkerKey?: (row: T) => string;
  toJob: (row: T) => Job;
  limit: number;
}): Promise<Job[]> {
  const notes = await getHolooSyncFailureNotes();
  const policy = holooRetryPolicy();
  const now = Date.now();
  const jobs: Job[] = [];

  for (let skip = 0; skip < SCAN_WINDOW && jobs.length < input.limit; skip += SCAN_PAGE_SIZE) {
    const page = await input.fetchPage(skip, Math.min(SCAN_PAGE_SIZE, SCAN_WINDOW - skip));
    if (!page.length) break;
    const have = await existingMarkers(page.map(input.markerKey));
    const priorKey = input.priorMarkerKey;
    const posted = priorKey ? await postedMarkers(page.map(priorKey)) : null;
    for (const row of page) {
      const markerKey = input.markerKey(row);
      if (have.has(markerKey)) continue;
      // Nothing to reverse until the sale itself posted.
      if (posted && !posted.has(priorKey!(row))) continue;
      if (!shouldRetryHolooDocument(notes.get(markerKey), now, policy).retry) continue;
      jobs.push(input.toJob(row));
      if (jobs.length >= input.limit) break;
    }
    if (page.length < SCAN_PAGE_SIZE) break;
  }

  return jobs;
}

const trackerKey = (row: any, prefix: 'tracker' | 'tracker-return') =>
  `${prefix}:${row.serviceId}:${String(row.vendorId || '-')}:${String(row.orderId || row._id)}`;

/**
 * One group of work, oldest-first. Sales come before the returns that reverse
 * them so a cancelation posted in the same run has its sale to point at.
 */
async function loadBatch(limit: number): Promise<Job[]> {
  const sales = await collectPending({
    limit,
    fetchPage: (skip, pageLimit) =>
      InvoiceModel.find({ status: 'paid' })
        .sort({ createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(pageLimit)
        .select('_id number')
        .lean()
        .exec(),
    markerKey: (row: any) => `invoice:${String(row.number ?? '')}`,
    toJob: (row: any) => ({
      id: String(row._id),
      markerKey: `invoice:${String(row.number ?? '')}`,
      label: `sale ${String(row.number ?? '')}`,
      run: syncInvoiceToHoloo,
    }),
  });

  const trackers = await collectPending({
    limit,
    fetchPage: (skip, pageLimit) =>
      TrackerModel.find({ serviceId: { $in: ['dgk', 'basalaam', 'snapp'] } })
        .sort({ createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(pageLimit)
        .select('_id serviceId vendorId orderId')
        .lean()
        .exec(),
    markerKey: (row: any) => trackerKey(row, 'tracker'),
    toJob: (row: any) => ({
      id: String(row._id),
      markerKey: trackerKey(row, 'tracker'),
      label: `marketplace ${String(row.orderId ?? row._id)}`,
      run: syncTrackerToHoloo,
    }),
  });

  const returns = await collectPending({
    limit,
    fetchPage: (skip, pageLimit) =>
      InvoiceModel.find({ status: { $in: ['canceled', 'refunded'] } })
        .sort({ updatedAt: 1, _id: 1 })
        .skip(skip)
        .limit(pageLimit)
        .select('_id number')
        .lean()
        .exec(),
    markerKey: (row: any) => `return:${String(row.number ?? '')}`,
    priorMarkerKey: (row: any) => `invoice:${String(row.number ?? '')}`,
    toJob: (row: any) => ({
      id: String(row._id),
      markerKey: `return:${String(row.number ?? '')}`,
      label: `return ${String(row.number ?? '')}`,
      run: syncReturnToHoloo,
    }),
  });

  const trackerReturns = await collectPending({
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
    markerKey: (row: any) => trackerKey(row, 'tracker-return'),
    priorMarkerKey: (row: any) => trackerKey(row, 'tracker'),
    toJob: (row: any) => ({
      id: String(row._id),
      markerKey: trackerKey(row, 'tracker-return'),
      label: `marketplace-return ${String(row.orderId ?? row._id)}`,
      run: syncTrackerReturnToHoloo,
    }),
  });

  return [...sales, ...trackers, ...returns, ...trackerReturns].slice(0, limit);
}

async function phaseDocuments(): Promise<void> {
  const first = await loadBatch(BATCH);
  log(`documents: ${first.length} retry-eligible document(s) in the first group of ${BATCH}`);
  if (!APPLY) {
    for (const job of first.slice(0, 10)) log(`documents: DRY-RUN would post ${job.label}`);
    return;
  }

  let posted = 0;
  let skipped = 0;
  let failed = 0;
  const skipReasons: Record<string, number> = {};

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    const batch = await loadBatch(BATCH);
    if (!batch.length) {
      log('documents: nothing retry-eligible left');
      break;
    }

    log(`documents: round ${round} — ${batch.length} document(s)`);
    for (const job of batch) {
      try {
        const result = await job.run(job.id);
        if (result.ok) {
          posted += 1;
          log(`  OK   ${job.label} ${result.erpcode || ''}`.trimEnd());
        } else {
          skipped += 1;
          const reason = String(result.skipped || 'not_synced');
          skipReasons[reason] = (skipReasons[reason] || 0) + 1;
          log(`  SKIP ${job.label}: ${reason}`);
        }
      } catch (error) {
        failed += 1;
        log(`  FAIL ${job.label}: ${error instanceof Error ? error.message : String(error)}`);
      }
      if (DOC_DELAY_MS > 0) await delay(DOC_DELAY_MS);
    }

    log(`documents: progress posted=${posted} skipped=${skipped} failed=${failed}`);
    if (ROUND_DELAY_MS > 0) await delay(ROUND_DELAY_MS);
  }

  log(`documents: DONE posted=${posted} skipped=${skipped} failed=${failed}`);
  if (Object.keys(skipReasons).length) {
    log(`documents: skip reasons ${JSON.stringify(skipReasons)}`);
  }
}

// ── main ─────────────────────────────────────────────────────────────────────

async function main() {
  await connectMongoose();

  log(
    APPLY
      ? 'APPLY mode — this posts real documents into Holoo'
      : 'DRY-RUN — nothing is written; re-run with APPLY=1',
  );
  log(
    `phases=${PHASES.join(',')} reset=${RESET} batch=${BATCH} ` +
      `docDelay=${DOC_DELAY_MS}ms roundDelay=${ROUND_DELAY_MS}ms`,
  );

  if (PHASES.includes('reset')) await phaseReset();
  if (PHASES.includes('products')) await phaseProducts();
  if (PHASES.includes('documents')) await phaseDocuments();

  log('repair finished');
  process.exit(0);
}

main().catch((error) => {
  console.error('FATAL', error instanceof Error ? error.message : error);
  process.exit(1);
});
