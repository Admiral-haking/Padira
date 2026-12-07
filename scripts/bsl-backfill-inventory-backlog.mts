/**
 * Settle Basalam orders that were flagged as inventory backlog.
 *
 * The order sync only deducts inside its 7-day settle window, so a live order
 * discovered after that window is parked with `inventoryBacklogAt` rather than
 * silently deducted — re-deducting months of history would double-count against
 * quantities an operator has already corrected by hand. This script is the
 * deliberate other half: review the parked rows, then settle the ones that
 * really never left site stock.
 *
 *   npm run bsl:backfill-backlog              # report only
 *   APPLY=1 npm run bsl:backfill-backlog      # deduct them for real
 *   APPLY=1 ORDER=12345 npm run bsl:backfill-backlog   # one order
 *
 * Every deduction goes through the same marketplace ledger the live sync uses,
 * so a row that somehow did deduct is recognised as a duplicate and skipped.
 */
import { readFileSync } from 'node:fs';

import { connectMongoose } from '@/lib/mongoose';
import BslOrder from '@/models/basalaam/orders';
import BslVariantModel from '@/models/basalaam/variants';
import { applyMarketplaceInventoryMovement } from '@/services/inventory/marketplace-order-movement';
import { syncVariantStockById } from '@/services/sync/service-stock';

const ENV_FILE = process.env.BSL_ENV_FILE || '.env.production';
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
const ONLY_ORDER = process.env.ORDER ? Number(process.env.ORDER) : undefined;
const LIMIT = Math.max(1, Number(process.env.LIMIT || 500) || 500);

function fmt(value: unknown) {
  return new Intl.NumberFormat('en-US').format(Number(value) || 0);
}

async function main() {
  await connectMongoose();

  const rows = await BslOrder.find({
    inventoryBacklogAt: { $exists: true },
    inventoryState: { $ne: 'applied' },
    ...(ONLY_ORDER ? { bslOrderId: ONLY_ORDER } : {}),
  })
    .sort({ inventoryBacklogAt: 1 })
    .limit(LIMIT)
    .lean()
    .exec();

  if (!rows.length) {
    console.log('no Basalam inventory backlog rows to settle');
    return;
  }

  console.log(`${rows.length} backlog row(s)${APPLY ? '' : ' — dry run, nothing will change'}`);
  let settled = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of rows) {
    const variants = await BslVariantModel.find(
      {
        vendorId: row.vendorId,
        bslProductId: row.bslProductId,
        bslVariantId: row.bslVariantId ?? null,
      },
      { variantId: 1 },
    )
      .lean()
      .exec();
    const variantIds = variants.map((item) => item.variantId).filter(Boolean);

    const label = `order ${row.bslOrderId} item ${row.bslOrderItemId} qty ${fmt(row.quantity)}`;
    if (!variantIds.length) {
      console.log(`  skip  ${label} — no linked site variant`);
      skipped += 1;
      continue;
    }
    if (!APPLY) {
      console.log(`  would deduct  ${label} → ${variantIds.length} variant(s)`);
      settled += 1;
      continue;
    }

    try {
      const movement = await applyMarketplaceInventoryMovement({
        channel: 'basalaam',
        vendorId: String(row.vendorId),
        externalOrderId: row.bslOrderId,
        externalOrderItemId: row.bslOrderItemId,
        inventoryLineKey: `order:${row.bslOrderId}:item:${row.bslOrderItemId}`,
        operation: 'deduct',
        orderModel: BslOrder,
        orderDocumentId: row._id,
        orderMatch: { inventoryState: { $ne: 'applied' } },
        orderSet: {},
        orderUnset: ['inventoryProcessingAt', 'inventoryProcessingOp', 'inventoryBacklogAt'],
        targetInventoryState: 'applied',
        variantIds,
        quantityDelta: -row.quantity,
        clampToZero: true,
        metadata: { backfill: 'inventory-backlog' },
      });
      console.log(
        `  ${movement.duplicate ? 'already done' : 'deducted'}  ${label}` +
          (movement.shortfallQuantity ? ` (shortfall ${fmt(movement.shortfallQuantity)})` : ''),
      );
      settled += 1;
      await Promise.allSettled(
        movement.variantIds.map((variantId) => syncVariantStockById(variantId)),
      );
    } catch (error) {
      failed += 1;
      console.error(`  FAIL  ${label} — ${error instanceof Error ? error.message : error}`);
    }
  }

  console.log(
    `\n${APPLY ? 'settled' : 'would settle'} ${settled}, skipped ${skipped}, failed ${failed}`,
  );
  if (!APPLY) console.log('re-run with APPLY=1 to deduct these orders for real');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
