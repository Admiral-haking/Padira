/**
 * Read-only audit: which Basalam items currently have a ZERO/invalid price?
 *
 * For every cached Basalam variant whose price is <= 0 it shows the linked site
 * price (تومان) that SHOULD be there, grouped by vendor. Touches nothing — pure
 * report so we can size the damage and confirm the correct prices before any fix.
 *
 * Run:
 *   npm run bsl:zero-prices
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import BslVariantModel from '@/models/basalaam/variants';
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
  /* env file optional if vars already set */
}

async function siteListPrice(barcode: string): Promise<number | null> {
  if (!barcode) return null;
  // No positional `.$` projection here: the $or across barcode/sku makes Mongo's
  // positional operator throw when the match came from the other field. Fetch the
  // variants and pick the matching one in JS instead.
  const product = await ProductModel.findOne(
    { $or: [{ 'variants.barcode': barcode }, { 'variants.sku': barcode }] },
    { variants: 1 },
  ).lean();
  const sv = product?.variants?.find((v: any) => v?.barcode === barcode || v?.sku === barcode);
  const amount = Number(sv?.price?.amount ?? 0);
  return amount > 0 ? Math.floor(amount) : null;
}

async function main() {
  await connectMongoose();

  const zeros = await BslVariantModel.find({
    $or: [{ price: { $lte: 0 } }, { price: { $exists: false } }, { price: null }],
  })
    .lean()
    .exec();

  console.log(`\nBasalam cached variants with zero/invalid price: ${zeros.length}\n`);

  const byVendor = new Map<string, number>();
  let fixable = 0;
  let unknownSite = 0;
  const rows: string[] = [];

  for (const z of zeros) {
    const barcode = String((z as any).barcode ?? '').trim();
    const sitePrice = await siteListPrice(barcode);
    if (sitePrice) fixable += 1;
    else unknownSite += 1;
    byVendor.set((z as any).vendorId ?? '?', (byVendor.get((z as any).vendorId ?? '?') ?? 0) + 1);
    rows.push(
      `${(z as any).vendorId ?? '?'} | barcode=${barcode || '-'} | bslProductId=${(z as any).bslProductId ?? '-'} | cachedPrice=${(z as any).price ?? 'null'} | sitePrice(تومان)=${sitePrice ?? 'NOT FOUND'}`,
    );
  }

  console.log('Per vendor:');
  for (const [vendor, count] of byVendor) console.log(`  ${vendor}: ${count}`);
  console.log(`\nFixable from site price: ${fixable}   |   No site price found: ${unknownSite}\n`);
  console.log('Items:');
  for (const r of rows) console.log('  ' + r);

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
