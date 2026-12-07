/**
 * Backfill every paid site invoice that can be posted to Holoo and does not
 * already have a Holoo marker. Intended for long-running production catch-up:
 *
 *   APPLY=1 npm run holoo:backfill-unsynced-invoices
 *
 * The script keeps moving past fixable failures (for example missing product
 * prefix mapping) so one old invoice cannot block later eligible invoices.
 */
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import { connectMongoose } from '@/lib/mongoose';
import { InvoiceModel } from '@/models/orders/Invoice';
import ServiceInfoModel from '@/models/settings/serviceInfo';
import { syncInvoiceToHoloo } from '@/services/holoo/sync-invoice';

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
const INVOICE_DELAY_MS = Math.max(0, Number(process.env.INVOICE_DELAY_MS || 1500) || 1500);
const BATCH_DELAY_MS = Math.max(0, Number(process.env.BATCH_DELAY_MS || 15000) || 15000);
const MAX_ROUNDS = Math.max(1, Number(process.env.MAX_ROUNDS || 10000) || 10000);

async function syncedInvoiceNumbers(): Promise<Set<string>> {
  const markers = await ServiceInfoModel.find(
    { service: 'holoo', vendorId: HOLOO_CONNECTION_ID, id: { $regex: '^invoice:' } },
    { id: 1 },
  )
    .lean()
    .exec();
  return new Set(
    markers
      .map((row) =>
        String((row as { id?: string }).id ?? '')
          .replace(/^invoice:/, '')
          .trim(),
      )
      .filter(Boolean),
  );
}

async function loadBatch(excludeIds: Set<string>) {
  const syncedNumbers = await syncedInvoiceNumbers();
  return InvoiceModel.find({
    status: 'paid',
    number: { $nin: Array.from(syncedNumbers) },
    ...(excludeIds.size ? { _id: { $nin: Array.from(excludeIds) } } : {}),
  })
    .sort({ createdAt: 1, _id: 1 })
    .limit(BATCH)
    .select('_id number createdAt')
    .lean()
    .exec();
}

async function main() {
  await connectMongoose();

  if (!APPLY) {
    const pending = await loadBatch(new Set());
    console.log(`DRY-RUN: ${pending.length} pending invoice(s) in first batch.`);
    console.log('Re-run with APPLY=1 to post them to Holoo.');
    process.exit(0);
  }

  const failedThisRun = new Set<string>();
  let posted = 0;
  let skipped = 0;
  let failed = 0;

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    const batch = await loadBatch(failedThisRun);
    if (!batch.length) {
      console.log('No more unattempted paid invoices without Holoo markers.');
      break;
    }

    console.log(`round ${round}: processing ${batch.length} invoice(s)`);
    for (const invoice of batch) {
      const id = String(invoice._id);
      try {
        const result = await syncInvoiceToHoloo(id);
        if (result.ok) {
          posted += 1;
          console.log(`  OK ${invoice.number} ${result.erpcode || ''}`.trim());
        } else {
          skipped += 1;
          failedThisRun.add(id);
          console.log(`  SKIP ${invoice.number}: ${result.skipped || 'not_synced'}`);
        }
      } catch (error) {
        failed += 1;
        failedThisRun.add(id);
        console.log(
          `  FAIL ${invoice.number}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      if (INVOICE_DELAY_MS > 0) await delay(INVOICE_DELAY_MS);
    }

    console.log(
      `progress: posted=${posted}, skipped=${skipped}, failed=${failed}, deferred=${failedThisRun.size}`,
    );
    if (BATCH_DELAY_MS > 0) await delay(BATCH_DELAY_MS);
  }

  console.log(`DONE posted=${posted}, skipped=${skipped}, failed=${failed}`);
  process.exit(0);
}

main().catch((error) => {
  console.error('FATAL', error);
  process.exit(1);
});
