/**
 * One-off migration: clamp any negative variant inventory to 0.
 * Run: node --import tsx scripts/normalize-negative-stock.mts   (or via esbuild bundle)
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';

const ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
    v = v.slice(1, -1);
  if (!process.env[m[1]]) process.env[m[1]] = v;
}

async function main() {
  await connectMongoose();
  const before = await ProductModel.countDocuments({ 'variants.inventory.quantity': { $lt: 0 } });
  console.log('products with a negative variant stock:', before);

  const res = await ProductModel.updateMany(
    { 'variants.inventory.quantity': { $lt: 0 } },
    { $set: { 'variants.$[v].inventory.quantity': 0 } },
    { arrayFilters: [{ 'v.inventory.quantity': { $lt: 0 } }] },
  );
  console.log('matched:', res.matchedCount, 'modified:', res.modifiedCount);

  const after = await ProductModel.countDocuments({ 'variants.inventory.quantity': { $lt: 0 } });
  console.log('remaining negative:', after);
  process.exit(0);
}

main().catch((e) => {
  console.error('FATAL', e?.message || e);
  process.exit(1);
});
