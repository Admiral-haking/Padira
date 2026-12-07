/**
 * READ-ONLY probe. No writes to Digikala.
 *
 * Two questions, both blocking the "موجودی هست ولی نمی‌فروشه" fix:
 *  1. Is our cached `active:false` real, or is it stale catalog-pull data?
 *  2. What does Digikala actually report for the variants whose re-activation
 *     we keep getting a 400 on?
 *
 * Walks the vendor's variant list (the same GET the catalog pull uses) and
 * compares Digikala's live `active` against our stored one.
 */
import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { connectMongoose } from '@/lib/mongoose';
import DgkVariantModel from '@/models/digikala/variants';
import { dgkGetVariants } from '@/services/digikala/get-variants';
import { getVendors } from '@/services/settings/vendorService';

inspect.defaultOptions.depth = null;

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

const MAX_PAGES = Number(process.env.MAX_PAGES || 6);

async function main() {
  await connectMongoose();
  const vendors = await getVendors('dgk');
  console.log('vendors:', vendors);

  for (const vendorId of vendors) {
    console.log(`\n${'='.repeat(70)}\nvendor ${vendorId}`);
    const live = new Map<number, { active: unknown; stock: unknown; title?: string }>();
    let pages = 1;
    for (let page = 1; page <= Math.min(pages, MAX_PAGES); page += 1) {
      const res = await dgkGetVariants(vendorId, page);
      pages = res.pager.total_pages;
      for (const item of res.items as Array<Record<string, unknown>>) {
        live.set(Number(item.product_variant_id), {
          active: item.active,
          stock: item.marketplace_seller_stock,
          title: typeof item.title === 'string' ? item.title.slice(0, 40) : undefined,
        });
      }
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
    console.log(`fetched ${live.size} live variants (of ${pages} pages, capped at ${MAX_PAGES})`);

    const cached = await DgkVariantModel.find(
      { vendorId, dgkVariantId: { $in: [...live.keys()] } },
      { dgkVariantId: 1, active: 1, quantity: 1, barcode: 1, lastIntendedSellerStock: 1 },
    ).lean();

    let agree = 0;
    const staleInactive: unknown[] = [];
    const staleActive: unknown[] = [];
    for (const row of cached) {
      const liveRow = live.get(Number(row.dgkVariantId));
      if (!liveRow) continue;
      const liveActive = liveRow.active !== false;
      const ourActive = row.active !== false;
      if (liveActive === ourActive) {
        agree += 1;
        continue;
      }
      const entry = {
        dgkVariantId: row.dgkVariantId,
        barcode: row.barcode,
        ourActive,
        liveActive,
        ourQuantity: row.quantity,
        liveStock: liveRow.stock,
        title: liveRow.title,
      };
      if (!ourActive && liveActive) staleInactive.push(entry);
      else staleActive.push(entry);
    }

    console.log(`active flag agrees on ${agree}/${cached.length} compared rows`);
    console.log(
      `we say INACTIVE but Digikala says ACTIVE: ${staleInactive.length}`,
      staleInactive.slice(0, 8),
    );
    console.log(
      `we say ACTIVE but Digikala says INACTIVE: ${staleActive.length}`,
      staleActive.slice(0, 8),
    );

    // What do the genuinely-inactive-with-stock rows look like live?
    const inactiveLive = [...live.entries()]
      .filter(([, row]) => row.active === false && Number(row.stock) > 0)
      .slice(0, 8);
    console.log(`live rows that are INACTIVE with positive stock: ${inactiveLive.length}`);
    inactiveLive.forEach(([id, row]) => console.log({ dgkVariantId: id, ...row }));
  }

  process.exit(0);
}

main().catch((error) => {
  console.error('probe failed:', error?.message ?? error, (error as { data?: unknown })?.data);
  process.exit(1);
});
