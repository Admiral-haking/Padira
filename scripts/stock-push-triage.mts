/**
 * Why does a stock push report success while the marketplace number never moves?
 *
 * Read-only triage. Answers, in order:
 *  1. Is the outbound job even running, and what did it report?
 *  2. Is the outbox stuck (pending/failed jobs, with their error text)?
 *  3. Are variants being resolved to zero linked rows (the "succeeded, attempted 0"
 *     shape that looks like success and pushes nothing)?
 *  4. For rows that ARE linked: is the link by variantId, by barcode, or stale?
 *  5. Did anything get frozen (which legitimately forces a 0)?
 *
 *   npm run stock:triage
 */
import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { connectMongoose } from '@/lib/mongoose';

inspect.defaultOptions.depth = null;
inspect.defaultOptions.maxArrayLength = 40;
inspect.defaultOptions.maxStringLength = 400;
import ProductModel from '@/models/catalog/Product';
import DgkVariantModel from '@/models/digikala/variants';
import MarketplaceStockPushJobModel from '@/models/inventory/MarketplaceStockPushJob';
import { SyncJobModel } from '@/models/sync/job';
import SyncWatermarkModel from '@/models/sync/SyncWatermark';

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
  /* env optional */
}

function head(title: string) {
  console.log(`\n${'='.repeat(72)}\n${title}\n${'='.repeat(72)}`);
}

async function main() {
  await connectMongoose();

  head('1. stock-to-services jobs (most recent 6)');
  const jobs = await SyncJobModel.find({ type: 'stock-to-services' })
    .sort({ updatedAt: -1 })
    .limit(6)
    .lean();
  for (const job of jobs) {
    console.log({
      status: job.status,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt,
      error: job.error,
      result: job.result,
    });
  }

  head('2. stock push watermark');
  console.log(await SyncWatermarkModel.findOne({ key: 'stock-to-services' }).lean());

  head('3. marketplace stock push outbox — counts by status');
  console.log(
    await MarketplaceStockPushJobModel.aggregate([
      { $group: { _id: '$status', n: { $sum: 1 }, maxAttempts: { $max: '$attemptCount' } } },
      { $sort: { n: -1 } },
    ]),
  );

  head('4. outbox jobs that are failing (top 15 by attempts)');
  const failing = await MarketplaceStockPushJobModel.find({
    status: { $in: ['failed', 'pending'] },
  })
    .sort({ attemptCount: -1 })
    .limit(15)
    .lean();
  for (const job of failing) {
    console.log({
      variantId: String(job.variantId),
      barcode: job.barcode,
      stock: job.stock,
      lastAppliedStock: job.lastAppliedStock,
      attempts: job.attemptCount,
      status: job.status,
      summary: job.lastSummary,
      errors: (job.errorMessages ?? []).slice(0, 2),
    });
  }

  head('5. outbox jobs that "applied" with ZERO service requests (silent no-op)');
  const noop = await MarketplaceStockPushJobModel.find({
    status: 'applied',
    'lastSummary.attempted': 0,
  })
    .sort({ updatedAt: -1 })
    .limit(15)
    .lean();
  console.log(
    `count(applied & attempted=0) = ${await MarketplaceStockPushJobModel.countDocuments({
      status: 'applied',
      'lastSummary.attempted': 0,
    })}`,
  );
  for (const job of noop) {
    console.log({
      variantId: String(job.variantId),
      barcode: job.barcode,
      stock: job.stock,
      summary: job.lastSummary,
    });
  }

  head('6. frozen variants');
  const frozen = await ProductModel.aggregate([
    { $unwind: '$variants' },
    { $match: { 'variants.inventory.frozen': true } },
    {
      $project: {
        _id: 0,
        barcode: '$variants.barcode',
        quantity: '$variants.inventory.quantity',
        reason: '$variants.inventory.frozenReason',
      },
    },
    { $limit: 20 },
  ]);
  console.log(`frozen count (capped 20 shown): ${frozen.length}`);
  frozen.forEach((row) => console.log(row));

  head('7. Digikala link health for currently-mismatched rows');
  // For each dgk row whose cached quantity differs from the site variant it maps
  // to by barcode, show whether variantId links correctly, is stale, or is unset.
  const sample = await DgkVariantModel.aggregate([
    { $match: { barcode: { $nin: [null, ''] } } },
    {
      $lookup: {
        from: 'products',
        let: { bc: '$barcode' },
        pipeline: [
          { $match: { $expr: { $in: ['$$bc', { $ifNull: ['$variants.barcode', []] }] } } },
          { $unwind: '$variants' },
          { $match: { $expr: { $eq: ['$variants.barcode', '$$bc'] } } },
          {
            $project: {
              _id: 0,
              siteVariantId: '$variants._id',
              siteQuantity: { $ifNull: ['$variants.inventory.quantity', 0] },
              frozen: { $ifNull: ['$variants.inventory.frozen', false] },
            },
          },
          { $limit: 1 },
        ],
        as: 'site',
      },
    },
    { $unwind: '$site' },
    {
      $addFields: {
        linkState: {
          $cond: [
            { $not: ['$variantId'] },
            'unlinked',
            {
              $cond: [{ $eq: ['$variantId', '$site.siteVariantId'] }, 'linked', 'STALE'],
            },
          ],
        },
        drift: { $subtract: [{ $ifNull: ['$quantity', 0] }, '$site.siteQuantity'] },
      },
    },
    { $match: { drift: { $ne: 0 } } },
    {
      $group: {
        _id: '$linkState',
        rows: { $sum: 1 },
        sample: {
          $push: {
            vendorId: '$vendorId',
            barcode: '$barcode',
            dgkQuantity: '$quantity',
            siteQuantity: '$site.siteQuantity',
            sellerReservation: '$sellerReservation',
            digikalaReservation: '$digikalaReservation',
            warehouseStock: '$warehouseStock',
            active: '$active',
            lastIntendedSellerStock: '$lastIntendedSellerStock',
            lastStockPushedAt: '$lastStockPushedAt',
            frozen: '$site.frozen',
          },
        },
      },
    },
  ]);
  for (const group of sample) {
    console.log(`\n--- linkState=${group._id}  mismatchedRows=${group.rows}`);
    group.sample.slice(0, 6).forEach((row: unknown) => console.log(row));
  }

  head('8. rows we PUSHED recently — did Digikala keep the number?');
  const pushed = await DgkVariantModel.find(
    { lastStockPushedAt: { $exists: true } },
    {
      vendorId: 1,
      barcode: 1,
      quantity: 1,
      lastIntendedSellerStock: 1,
      lastStockPushedAt: 1,
      active: 1,
      warehouseStock: 1,
      sellerReservation: 1,
      digikalaReservation: 1,
    },
  )
    .sort({ lastStockPushedAt: -1 })
    .limit(15)
    .lean();
  pushed.forEach((row) => console.log(row));

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
