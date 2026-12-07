/**
 * Why do some inventory-comparison rows never reconcile (failed=0 but stay)?
 * For each LINKED marketplace record whose cached quantity != site stock, dump
 * the record so we can see the real reason: stale/duplicate record, dead barcode,
 * missing barcode (not pushable), etc. Read-only.
 *
 *   npm run stock:residual
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';
import DgkVariantModel from '@/models/digikala/variants';
import BslVariantModel from '@/models/basalaam/variants';
import SnapVariantModel from '@/models/snapp/variants';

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

const LIMIT = Number(process.env.LIMIT || 40);

async function main() {
  await connectMongoose();

  // Build site variant map: _id -> { barcode, stock }
  const products = await ProductModel.find(
    { 'variants.0': { $exists: true } },
    { 'variants._id': 1, 'variants.barcode': 1, 'variants.inventory.quantity': 1 },
  ).lean();
  const siteByVariantId = new Map<string, { barcode?: string; stock: number }>();
  const siteByBarcode = new Map<string, { variantId: string; stock: number }>();
  for (const p of products)
    for (const v of (p as any).variants ?? []) {
      const stock = Math.max(0, Number(v.inventory?.quantity ?? 0) || 0);
      siteByVariantId.set(String(v._id), { barcode: v.barcode, stock });
      if (v.barcode) siteByBarcode.set(String(v.barcode), { variantId: String(v._id), stock });
    }

  const services: Array<[string, any]> = [
    ['dgk', DgkVariantModel],
    ['bsl', BslVariantModel],
    ['snp', SnapVariantModel],
  ];

  let totalLinked = 0;
  let mismatched = 0;
  const samples: string[] = [];
  const reasons = new Map<string, number>();

  for (const [svc, Model] of services) {
    const rows = await Model.find(
      { variantId: { $ne: null } },
      { vendorId: 1, barcode: 1, quantity: 1, variantId: 1 },
    ).lean();
    for (const r of rows as any[]) {
      totalLinked += 1;
      const site = siteByVariantId.get(String(r.variantId));
      if (!site) {
        // linked to a variant that no longer exists on the site
        mismatched += 1;
        reasons.set('site-variant-missing', (reasons.get('site-variant-missing') || 0) + 1);
        if (samples.length < LIMIT)
          samples.push(
            `${svc}/${r.vendorId}/${r.barcode || '(no barcode)'} qty=${r.quantity} -> site variant GONE`,
          );
        continue;
      }
      if (Number(r.quantity) === site.stock) continue;
      mismatched += 1;
      const bc = String(r.barcode || '').trim();
      let reason = 'qty differs';
      if (!bc) reason = 'no barcode (not pushable)';
      else if (bc !== String(site.barcode || '') && !siteByBarcode.has(bc))
        reason = 'barcode not on site (stale/dead?)';
      reasons.set(reason, (reasons.get(reason) || 0) + 1);
      if (samples.length < LIMIT)
        samples.push(
          `${svc}/${r.vendorId}/${bc || '(no barcode)'} qty=${r.quantity} siteStock=${site.stock} [${reason}]`,
        );
    }
  }

  console.log(`\nLinked marketplace records: ${totalLinked}`);
  console.log(`Mismatched (won't show synced): ${mismatched}\n`);
  console.log('Reasons:');
  for (const [k, n] of [...reasons.entries()].sort((a, z) => z[1] - a[1]))
    console.log(`  ${k}: ${n}`);
  console.log('\nSamples:');
  for (const s of samples) console.log('  ' + s);

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
