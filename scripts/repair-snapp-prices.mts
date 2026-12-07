/**
 * One-off repair for the Snapp ×10 price bug.
 *
 * Background: until the fix, prices this app pushed to Snapp were multiplied by 10
 * (treated as ریال instead of تومان). The variant sync then read those inflated
 * values back into the local cache, so the affected Snapp prices ended up 10× too
 * high. Prices set MANUALLY in the Snapp panel were never touched and are correct,
 * so we must NOT divide everything by 10 — only the corrupted ones.
 *
 * Detection: the audit log is empty, so we use the linked SITE variant price as the
 * reference. A Snapp price that sits at ~10× its site price (ratio in [MIN, MAX])
 * is a clear fingerprint of the bug. The recovered value is the corrupted Snapp
 * price ÷ 10 (the original, independent Snapp price), NOT the site price — Snapp
 * prices are managed independently of the site.
 *
 * Only variants linked to a site product can be checked this way; unlinked Snapp
 * products are left untouched (report shows their count).
 *
 * Run (dry run, prints what it would do):
 *   npm run snapp:repair-prices
 * Apply for real:
 *   npm run snapp:repair-prices -- --apply
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import SnapVariantModel from '@/models/snapp/variants';
import ProductModel from '@/models/catalog/Product';
import { snpSyncPrice } from '@/services/snapp/sync-stock';

const ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
    v = v.slice(1, -1);
  if (!process.env[m[1]]) process.env[m[1]] = v;
}

const APPLY = process.argv.includes('--apply');
// A price is treated as ×10-corrupted when snap/site lands in this band.
const RATIO_MIN = 8;
const RATIO_MAX = 12;

async function main() {
  await connectMongoose();

  const snaps = await SnapVariantModel.find(
    { price: { $gt: 0 }, barcode: { $ne: null } },
    { barcode: 1, price: 1, vendorId: 1, displayName: 1 },
  ).lean();

  const barcodes = [...new Set(snaps.map((s) => s.barcode).filter(Boolean))] as string[];
  const prods = await ProductModel.find(
    { 'variants.barcode': { $in: barcodes } },
    { 'variants.barcode': 1, 'variants.price.amount': 1 },
  ).lean();

  const sitePrice = new Map<string, number>();
  for (const p of prods)
    for (const v of p.variants ?? [])
      if (v.barcode && !sitePrice.has(v.barcode))
        sitePrice.set(v.barcode, Number(v.price?.amount) || 0);

  const byVendor = new Map<string, { sku: string; price: number }[]>();
  let linked = 0;
  let corrupted = 0;
  for (const s of snaps) {
    const sp = sitePrice.get(s.barcode as string);
    if (!sp) continue;
    linked++;
    const ratio = s.price / sp;
    if (ratio < RATIO_MIN || ratio > RATIO_MAX) continue;
    corrupted++;
    const fixed = Math.round(s.price / 10);
    console.log(
      `  ${s.vendorId}/${s.barcode}: ${s.price.toLocaleString()} → ${fixed.toLocaleString()} تومان (site ${sp.toLocaleString()}) — ${(s.displayName || '').slice(0, 32)}`,
    );
    const list = byVendor.get(s.vendorId) ?? [];
    list.push({ sku: s.barcode as string, price: fixed });
    byVendor.set(s.vendorId, list);
  }

  console.log(
    `\nsnap-with-price=${snaps.length} linked-to-site=${linked} corrupted(~10×)=${corrupted}`,
  );
  if (corrupted === 0) {
    console.log('nothing to repair.');
    process.exit(0);
  }
  if (!APPLY) {
    console.log('DRY RUN — re-run with --apply to push the corrected prices to Snapp.');
    process.exit(0);
  }

  for (const [vendorId, items] of byVendor) {
    console.log(`pushing ${items.length} corrected prices to vendor ${vendorId}...`);
    try {
      await snpSyncPrice(vendorId, items);
    } catch (e) {
      console.error(`  vendor ${vendorId} failed:`, e instanceof Error ? e.message : e);
    }
  }
  console.log('done.');
  process.exit(0);
}

main().catch((e) => {
  console.error('FATAL', e?.message || e);
  process.exit(1);
});
