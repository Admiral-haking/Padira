/**
 * Diagnose why the variant list is empty: counts raw products, products with a
 * variants[0], runs the count fast-path and a minimal data pipeline, and prints a
 * sample document. Read-only.
 *
 *   npm run catalog:variants-debug
 */
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';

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

async function main() {
  await connectMongoose();

  const conn = mongoose.connection;
  console.log('DB name:', conn.name);
  console.log('Product collection:', ProductModel.collection.collectionName);

  const totalDocs = await ProductModel.countDocuments({});
  const withVariant0 = await ProductModel.countDocuments({ 'variants.0': { $exists: true } });
  const withVariantsField = await ProductModel.countDocuments({ variants: { $exists: true } });
  console.log({ totalDocs, withVariantsField, withVariant0 });

  // Count fast-path (same as the list service).
  const fast = await ProductModel.aggregate([
    { $match: { 'variants.0': { $exists: true } } },
    { $group: { _id: null, total: { $sum: { $size: '$variants' } } } },
  ]);
  console.log('fast-path total:', fast[0]?.total ?? 0);

  // Minimal data path.
  const rows = await ProductModel.aggregate([
    { $match: { 'variants.0': { $exists: true } } },
    { $unwind: '$variants' },
    { $limit: 3 },
    { $project: { _id: '$variants._id', barcode: '$variants.barcode', title: '$title' } },
  ]);
  console.log('sample rows:', JSON.stringify(rows, null, 2));

  // Raw sample doc.
  const sample = await ProductModel.findOne({}).lean();
  console.log('sample product _id:', sample?._id);
  console.log('sample title:', (sample as any)?.title);
  console.log(
    'sample variants type:',
    Array.isArray((sample as any)?.variants) ? 'array' : typeof (sample as any)?.variants,
  );
  console.log('sample variants length:', (sample as any)?.variants?.length);
  console.log('sample variant[0] keys:', Object.keys((sample as any)?.variants?.[0] ?? {}));

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
