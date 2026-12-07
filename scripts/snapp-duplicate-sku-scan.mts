/** Read-only audit of Snapp SKUs that address more than one cached product/site variant. */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import SnapVariantModel from '@/models/snapp/variants';
import ProductModel from '@/models/catalog/Product';

const envFile = process.env.HOLOO_ENV_FILE || '.env.production';
for (const line of readFileSync(envFile, 'utf8').split('\n')) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!match || process.env[match[1]]) continue;
  let value = match[2].trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  )
    value = value.slice(1, -1);
  process.env[match[1]] = value;
}

async function main() {
  await connectMongoose();
  const vendorId = String(process.env.VENDOR_ID || '').trim();
  const barcode = String(process.env.BARCODE || '').trim();
  const match = {
    barcode: { $nin: ['', null] },
    ...(vendorId ? { vendorId } : {}),
    ...(barcode ? { barcode } : {}),
  };
  const groups = await SnapVariantModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: { vendorId: '$vendorId', barcode: '$barcode' },
        rows: {
          $push: {
            id: { $toString: '$_id' },
            snpProductId: '$snpProductId',
            variantId: { $toString: '$variantId' },
            title: '$displayName',
            quantity: '$quantity',
          },
        },
        productIds: { $addToSet: '$snpProductId' },
        variantIds: { $addToSet: '$variantId' },
        count: { $sum: 1 },
      },
    },
    { $match: { $or: [{ count: { $gt: 1 } }, ...(barcode ? [{ count: { $gte: 1 } }] : [])] } },
    { $sort: { count: -1, '_id.vendorId': 1, '_id.barcode': 1 } },
    { $limit: Math.min(500, Math.max(1, Number(process.env.LIMIT || 100))) },
  ]);
  const variantIds = Array.from(
    new Set(
      groups.flatMap((group) =>
        group.rows.map((row: { variantId?: string }) => row.variantId).filter(Boolean),
      ),
    ),
  );
  const siteRows = barcode
    ? await ProductModel.find(
        { 'variants._id': { $in: variantIds } },
        { name: 1, slug: 1, 'variants.$': 1 },
      ).lean()
    : [];
  console.log(JSON.stringify({ groups: groups.length, rows: groups, siteRows }, null, 2));
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
