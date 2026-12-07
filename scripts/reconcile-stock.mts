/**
 * Observe every marketplace stock discrepancy and, only with APPLY=1, repeatedly
 * push the correct SITE stock to reviewed linked marketplace records.
 *
 * Reuses the same discovery logic as the periodic sync. The default mode is
 * read-only. APPLY=1 is an explicit operator mutation command and still stops
 * on no progress, mapping errors, provider errors, or the round cap.
 *
 * DRY-RUN by default (just counts). APPLY=1 to push.
 *
 *   npm run sync:reconcile-stock            # how many are out of sync
 *   APPLY=1 npm run sync:reconcile-stock    # push until zero
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import { findStockDiscrepancies, reconcileStockDiscrepancies } from '@/services/sync/service-stock';

const ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
try {
  for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
} catch {
  /* env file optional if vars already set */
}

const APPLY = process.env.APPLY === '1' || process.argv.includes('--apply');
const BATCH = Math.min(500, Math.max(1, Number(process.env.BATCH || 50)));
const MAX_ROUNDS = Math.min(500, Math.max(1, Number(process.env.MAX_ROUNDS || 500)));
const ROUND_DELAY_MS = Math.min(60_000, Math.max(0, Number(process.env.ROUND_DELAY_MS || 5_000)));

async function main() {
  await connectMongoose();

  const pending = await findStockDiscrepancies(100000);
  console.log(`\nMarketplace stock discrepancies: ${pending.length}`);

  if (!APPLY) {
    console.log('\nDRY-RUN — nothing pushed. Re-run with `APPLY=1`.\n');
    process.exit(0);
  }

  let round = 0;
  let totalSucceeded = 0;
  let lastErrors: string[] = [];

  for (; round < MAX_ROUNDS; round++) {
    const res = await reconcileStockDiscrepancies(BATCH, {
      apply: APPLY,
      explicitOperatorAction: APPLY,
    });
    if (res.attempted === 0) {
      const remainingNow = await findStockDiscrepancies(100000);
      if (remainingNow.length === 0) {
        console.log('All discrepancies resolved.');
      } else {
        console.log(
          `No repair was executed; ${remainingNow.length} discrepancies remain (likely locked or queued).`,
        );
      }
      break;
    }
    totalSucceeded += res.succeeded;
    lastErrors = res.errors;
    console.log(
      `  round ${round + 1}: attempted ${res.attempted}, ok ${res.succeeded}, failed ${res.failed}`,
    );
    if (res.succeeded === 0) {
      console.log('No progress this round — remaining items are stuck (see errors below).');
      break;
    }
    if (ROUND_DELAY_MS > 0) await new Promise((resolve) => setTimeout(resolve, ROUND_DELAY_MS));
  }

  const remaining = await findStockDiscrepancies(100000);
  console.log(`\nDone. Service pushes succeeded: ${totalSucceeded}`);
  console.log(`Remaining discrepancies: ${remaining.length}`);
  if (lastErrors.length) {
    console.log('Sample errors:');
    for (const e of lastErrors.slice(0, 8)) console.log('  - ' + e);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
