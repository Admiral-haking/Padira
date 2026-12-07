import mongoose from 'mongoose';
import { connectMongoose } from '../src/lib/mongoose';
import { reconcileSnappReservations } from '../src/services/snapp/reconcile-reservations';

const apply = process.argv.includes('--apply');
const batchSize = Number(
  process.argv
    .find((arg) => arg.startsWith('--batch-size='))
    ?.split('=')
    .slice(1)
    .join('='),
);
const vendorId = process.argv
  .find((arg) => arg.startsWith('--vendor-id='))
  ?.split('=')
  .slice(1)
  .join('=')
  .trim();

async function run() {
  await connectMongoose();
  const result = await reconcileSnappReservations({
    dryRun: !apply,
    batchSize: Number.isFinite(batchSize) ? batchSize : undefined,
    vendorId: vendorId || undefined,
  });
  console.info(JSON.stringify(result, null, 2));
  if (!apply) {
    console.info('Dry run complete; no SnapShop reservation or inventory data was changed.');
  }
}

run()
  .catch((error) => {
    console.error(
      error instanceof Error ? error.message : 'snapp_reservation_reconciliation_failed',
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
