/**
 * Read-only: does what we PUSH actually stick on Digikala?
 *
 * `lastIntendedSellerStock` is what we last sent; `quantity` is refreshed from
 * Digikala by the catalog pull. Where they disagree, the marketplace did not keep
 * our number — that is the "ست می‌شه ولی برمی‌گرده" symptom, measured.
 */
import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { connectMongoose } from '@/lib/mongoose';
import DgkVariantModel from '@/models/digikala/variants';
import BslVariantModel from '@/models/basalaam/variants';
import { ErrorLogModel } from '@/models/observability/ErrorLog';

inspect.defaultOptions.depth = null;
inspect.defaultOptions.maxStringLength = 700;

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
  console.log(`\n${'='.repeat(70)}\n${title}\n${'='.repeat(70)}`);
}

async function main() {
  await connectMongoose();

  head('A. Digikala: pushed value vs what Digikala now reports');
  console.log(
    await DgkVariantModel.aggregate([
      { $match: { lastIntendedSellerStock: { $exists: true } } },
      {
        $addFields: {
          kept: { $eq: [{ $ifNull: ['$quantity', 0] }, '$lastIntendedSellerStock'] },
        },
      },
      { $group: { _id: { kept: '$kept', active: '$active' }, n: { $sum: 1 } } },
      { $sort: { n: -1 } },
    ]),
  );

  head('B. samples where Digikala did NOT keep our number');
  const drifted = await DgkVariantModel.find(
    {
      lastIntendedSellerStock: { $exists: true },
      $expr: { $ne: [{ $ifNull: ['$quantity', 0] }, '$lastIntendedSellerStock'] },
    },
    {
      vendorId: 1,
      barcode: 1,
      dgkVariantId: 1,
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
    .limit(12)
    .lean();
  drifted.forEach((row) => console.log(row));

  head('C. Digikala listings currently deactivated');
  console.log(
    await DgkVariantModel.aggregate([
      { $group: { _id: '$active', n: { $sum: 1 } } },
      { $sort: { n: -1 } },
    ]),
  );

  head('D. deactivated rows that we believe hold stock');
  const inactiveWithStock = await DgkVariantModel.find(
    { active: false, lastIntendedSellerStock: { $gt: 0 } },
    {
      vendorId: 1,
      barcode: 1,
      dgkVariantId: 1,
      quantity: 1,
      lastIntendedSellerStock: 1,
      lastStockPushedAt: 1,
    },
  )
    .limit(12)
    .lean();
  console.log(
    `count = ${await DgkVariantModel.countDocuments({
      active: false,
      lastIntendedSellerStock: { $gt: 0 },
    })}`,
  );
  inactiveWithStock.forEach((row) => console.log(row));

  head('E. Basalam stock-update failures (full metadata)');
  const bslErrors = await ErrorLogModel.find({ source: 'basalaam.stock-update' })
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();
  bslErrors.forEach((row) =>
    console.log({ at: row.createdAt, msg: row.message, meta: row.metadata }),
  );

  head('F. Basalam: pushed vs cached');
  console.log(await BslVariantModel.aggregate([{ $group: { _id: null, rows: { $sum: 1 } } }]));

  head('G. duplicate (vendorId, barcode) groups per marketplace');
  for (const [label, model] of [
    ['dgk', DgkVariantModel],
    ['bsl', BslVariantModel],
  ] as const) {
    const dupes = await model.aggregate([
      { $match: { barcode: { $nin: [null, ''] } } },
      { $group: { _id: { vendorId: '$vendorId', barcode: '$barcode' }, n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
      { $count: 'groups' },
    ]);
    console.log(`${label}: (vendorId,barcode) groups with >1 row =`, dupes[0]?.groups ?? 0);
  }

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
