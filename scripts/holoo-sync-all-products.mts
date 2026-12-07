/**
 * One-off: push EVERY site product variant (active / draft / archived) that has a
 * barcode into Holoo, idempotently. Credentials are read from .env.development at
 * runtime and never printed.
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import { batchSyncProductsToHoloo } from '@/holoo';
import { holooVariantName } from '@/services/holoo/variant-name';
import ProductModel from '@/models/catalog/Product';

// ── Load .env.development into process.env without echoing any value ──────────
const ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
    v = v.slice(1, -1);
  if (!process.env[m[1]]) process.env[m[1]] = v;
}

const toRial = (toman: number) => Math.round((Number(toman) || 0) * 10);

async function main() {
  await connectMongoose();

  const products = await ProductModel.find(
    { 'variants.barcode': { $exists: true, $ne: '' } },
    {
      title: 1,
      status: 1,
      'variants.barcode': 1,
      'variants.sku': 1,
      'variants.price': 1,
      'variants.inventory': 1,
      'variants.attributeValues': 1,
    },
  ).lean();

  const items: Array<{ ref: string; barcode: string; name: string; sellprice: number }> = [];
  const seen = new Set<string>();
  const byStatus: Record<string, number> = {};
  for (const p of products as any[]) {
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
    for (const v of p.variants ?? []) {
      const barcode = String(v?.barcode ?? '').trim();
      if (!barcode || seen.has(barcode)) continue;
      seen.add(barcode);
      items.push({
        ref: String(v?.sku ?? barcode),
        barcode,
        name: holooVariantName(String(p?.title ?? ''), v),
        sellprice: toRial(Number(v?.price?.amount ?? 0)),
      });
    }
  }

  console.log('products by status:', JSON.stringify(byStatus));
  console.log('distinct barcodes to ensure in Holoo:', items.length);

  const CHUNK = 50;
  let created = 0,
    updated = 0,
    failed = 0;
  const failures: string[] = [];
  for (let i = 0; i < items.length; i += CHUNK) {
    const slice = items.slice(i, i + CHUNK);
    const report: any = await batchSyncProductsToHoloo(slice as any);
    for (const r of report.results ?? []) {
      if (!r.ok) {
        failed++;
        failures.push(`${r.ref}: ${r.reason || '?'}${r.detail ? ' — ' + r.detail : ''}`);
      } else if (r.action === 'created') created++;
      else updated++;
    }
    console.log(
      `  ${Math.min(i + CHUNK, items.length)}/${items.length} — created ${created} updated ${updated} failed ${failed}`,
    );
  }

  console.log(`\nDONE — created ${created}, updated ${updated}, failed ${failed}`);
  if (failures.length) {
    console.log('failure reasons (counts):');
    const counts: Record<string, number> = {};
    for (const f of failures) {
      const k = f.split(':')[1]?.trim() || f;
      counts[k] = (counts[k] || 0) + 1;
    }
    console.log(JSON.stringify(counts, null, 2));
    console.log('samples:\n' + failures.slice(0, 15).join('\n'));
  }
  process.exit(0);
}

main().catch((e) => {
  console.error('FATAL', e?.message || e);
  process.exit(1);
});
