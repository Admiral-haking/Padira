/**
 * Enforce: every Basalam item must be linked to a live site variant. Any Basalam
 * record that is NOT linked gets its stock set to 0 on Basalam (so it can't be
 * sold), and when EVERY variation of a product is unlinked the product is also
 * unpublished (archived). Partially-linked products keep their linked variations
 * live — only the unlinked variations are zeroed.
 *
 * "Linked" = the record's variantId points to an existing site variant, OR its
 * barcode / sku matches a site product variant's barcode or sku.
 *
 * Pushes via batch-updates (chunked, continue_on_error). DRY-RUN by default;
 * APPLY=1 to push.
 *
 *   npm run bsl:deactivate-unlinked            # preview
 *   APPLY=1 npm run bsl:deactivate-unlinked    # apply
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import BslVariantModel from '@/models/basalaam/variants';
import ProductModel from '@/models/catalog/Product';
import { bslBearerHeader } from '@/services/basalaam/auth';
import { PATCH } from '@/services/http/client';
import { bslApiRoutes, BSL_PRODUCT_STATUS } from '@/basalaam/constants/route';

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

const APPLY = process.env.APPLY === '1' || process.argv.includes('--apply');
const CHUNK_SIZE = 50;

type Rec = any;
type Group = {
  bslProductId: number;
  unpublish: boolean;
  variants: { id: number }[];
  productLevel: boolean;
  cacheIds: any[];
};

async function main() {
  await connectMongoose();

  // Build the site linkage sets once (variant _ids + barcodes + skus).
  console.log('Loading site variants…');
  const products = await ProductModel.find(
    {},
    { 'variants._id': 1, 'variants.barcode': 1, 'variants.sku': 1 },
  ).lean();
  const variantIdSet = new Set<string>();
  const codeSet = new Set<string>();
  for (const p of products) {
    for (const v of (p as any).variants ?? []) {
      if (v?._id) variantIdSet.add(String(v._id));
      if (v?.barcode) codeSet.add(String(v.barcode).trim());
      if (v?.sku) codeSet.add(String(v.sku).trim());
    }
  }
  console.log(`  site variants: ${variantIdSet.size} ids, ${codeSet.size} codes`);

  const isLinked = (rec: Rec): boolean => {
    if (rec.variantId && variantIdSet.has(String(rec.variantId))) return true;
    const bc = String(rec.barcode ?? '').trim();
    if (bc && codeSet.has(bc)) return true;
    const sku = String(rec.sku ?? '').trim();
    if (sku && codeSet.has(sku)) return true;
    return false;
  };

  const all = await BslVariantModel.find({}).lean();

  // vendorId → bslProductId → records
  const byVendor = new Map<string, Map<number, Rec[]>>();
  for (const rec of all) {
    const vendorId = String(rec.vendorId ?? '');
    const pid = Number(rec.bslProductId);
    if (!vendorId || !pid) continue;
    if (!byVendor.has(vendorId)) byVendor.set(vendorId, new Map());
    const m = byVendor.get(vendorId)!;
    if (!m.has(pid)) m.set(pid, []);
    m.get(pid)!.push(rec);
  }

  let totalLinked = 0;
  let totalUnlinked = 0;
  let variationsToZero = 0;

  // vendorId → groups to push
  const plan = new Map<string, Group[]>();

  for (const [vendorId, products] of byVendor) {
    const groups: Group[] = [];
    for (const [pid, recs] of products) {
      const unlinked = recs.filter((r) => !isLinked(r));
      totalLinked += recs.length - unlinked.length;
      totalUnlinked += unlinked.length;
      if (!unlinked.length) continue;

      // Rule (owner decision): hide unlinked items by zeroing stock ONLY — don't
      // juggle publish/unpublish. Basalam auto-hides a 0-stock item anyway.
      const g: Group = {
        bslProductId: pid,
        unpublish: false,
        variants: [],
        productLevel: false,
        cacheIds: [],
      };
      for (const r of unlinked) {
        if (r.bslVariantId) g.variants.push({ id: Number(r.bslVariantId) });
        else g.productLevel = true;
        g.cacheIds.push(r._id);
        variationsToZero += 1;
      }
      groups.push(g);
    }
    if (groups.length) plan.set(vendorId, groups);
  }

  console.log(`\nBasalam records: ${all.length}`);
  console.log(`  Linked to site:   ${totalLinked}`);
  console.log(`  Unlinked:         ${totalUnlinked}`);
  console.log(`  Variations to zero: ${variationsToZero}`);

  if (!APPLY) {
    console.log('\nDRY-RUN — nothing pushed. Re-run with `APPLY=1`.\n');
    process.exit(0);
  }

  let pushed = 0;
  let failed = 0;

  for (const [vendorId, groups] of plan) {
    let headers: Record<string, string>;
    let vendor_id: number;
    try {
      ({ headers, vendor_id } = await bslBearerHeader(vendorId));
    } catch (err: any) {
      console.error(`vendor ${vendorId}: token error (${err?.status ?? '?'}) — skipped`);
      failed += groups.length;
      continue;
    }

    let authBlocked = false;
    for (let start = 0; start < groups.length && !authBlocked; start += CHUNK_SIZE) {
      const chunk = groups.slice(start, start + CHUNK_SIZE);
      const data = chunk.map((g) => {
        const entry: any = { id: g.bslProductId };
        if (g.unpublish) entry.status = BSL_PRODUCT_STATUS.UNPUBLISHED;
        if (g.variants.length) entry.variants = g.variants.map((v) => ({ id: v.id, stock: 0 }));
        if (g.productLevel) entry.stock = 0;
        return entry;
      });

      let res: any;
      try {
        res = await PATCH(bslApiRoutes.batch_updates(vendor_id), { data }, headers);
      } catch (err: any) {
        if (err?.status === 401) {
          authBlocked = true;
          console.error(`vendor ${vendorId}: 401 — توکن نامعتبر، متوقف شد.`);
          break;
        }
        failed += chunk.length;
        console.error(
          `  chunk failed (${err?.status ?? '?'}): ${err?.data?.message ?? err?.message}`,
        );
        continue;
      }

      const rows: any[] = Array.isArray(res)
        ? res
        : (res?.data ?? res?.products ?? res?.result ?? []);
      const failedById = new Map<number, string>();
      if (Array.isArray(rows)) {
        for (const p of rows)
          if (p?.has_error) failedById.set(Number(p.id), p.error_message ?? 'unknown');
      }

      for (const g of chunk) {
        const failure = failedById.get(g.bslProductId);
        if (failure) {
          failed += 1;
          console.error(`  product ${g.bslProductId} rejected: ${failure}`);
          continue;
        }
        pushed += 1;
        await BslVariantModel.updateMany({ _id: { $in: g.cacheIds } }, { $set: { quantity: 0 } });
      }

      console.log(`  ${vendorId}: ${Math.min(start + CHUNK_SIZE, groups.length)}/${groups.length}`);
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  console.log(`\nDone. Products updated: ${pushed}   |   failed: ${failed}\n`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
