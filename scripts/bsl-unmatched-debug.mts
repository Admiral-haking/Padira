/**
 * Why don't Basalam items match the site? Buckets UNLINKED Basalam variants by
 * their sku/barcode shape and checks whether the site actually has that code, so
 * we can see the real reason (wrong/empty sku, dkp not in mirror, holoo code not
 * on site, etc.). Read-only.
 *
 *   npm run bsl:unmatched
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
  /* env optional */
}

function bucket(sku: string): string {
  if (!sku || sku === '-') return 'empty/-';
  if (sku.startsWith('dkp-')) return 'dkp-*';
  if (/^\d{3}-\d+$/.test(sku)) return 'holoo (NNN-NNN)';
  if (/^\d+$/.test(sku)) return 'numeric';
  return 'other';
}

async function main() {
  await connectMongoose();

  const total = await BslVariantModel.countDocuments({});
  const linked = await BslVariantModel.countDocuments({ variantId: { $ne: null } });
  const unlinked = await BslVariantModel.find({
    $or: [{ variantId: null }, { variantId: { $exists: false } }],
  })
    .lean()
    .exec();

  console.log(`\nBasalam variants: total=${total} linked=${linked} unlinked=${unlinked.length}\n`);

  const buckets = new Map<string, { count: number; siteHas: number; samples: string[] }>();
  for (const u of unlinked) {
    const sku = String((u as any).sku ?? (u as any).barcode ?? '').trim();
    const b = bucket(sku);
    if (!buckets.has(b)) buckets.set(b, { count: 0, siteHas: 0, samples: [] });
    const e = buckets.get(b)!;
    e.count += 1;
    // For a sample of each bucket, check if the site actually has this code.
    if (e.samples.length < 5) {
      const hit = sku
        ? await ProductModel.exists({
            $or: [{ 'variants.barcode': sku }, { 'variants.sku': sku }],
          })
        : null;
      e.samples.push(`${sku || '(empty)'}${hit ? ' [site HAS]' : ''}`);
      if (hit) e.siteHas += 1;
    }
  }

  console.log('Unlinked by sku shape:');
  for (const [b, e] of [...buckets.entries()].sort((a, z) => z[1].count - a[1].count)) {
    console.log(`  ${b}: ${e.count}`);
    for (const s of e.samples) console.log(`      e.g. ${s}`);
  }
  console.log(
    '\nNote: a sample tagged "[site HAS]" means the code exists on the site but the' +
      ' record is still unlinked — that points to a matching bug; otherwise the code' +
      " simply isn't on the site.\n",
  );

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
