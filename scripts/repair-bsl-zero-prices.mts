/**
 * Repair Basalam items whose price was zeroed: re-push the correct site price
 * (and stock + un-archive) for every cached Basalam variant with price <= 0 that
 * has a valid linked site price.
 *
 * Uses Basalam's official bulk update (batch-updates?continue_on_error=true) in
 * chunks: one call per chunk sets status=PUBLISHED + primary_price + stock and
 * returns per-product { has_error, error_message }, so a single bad product never
 * aborts the run. Items with NO site price (e.g. dkp-* Digikala imports) are
 * skipped — there is nothing to copy from.
 *
 * DRY-RUN by default (touches nothing). Pass --apply to actually push.
 *
 *   npm run bsl:repair-zero-prices            # dry-run preview
 *   npm run bsl:repair-zero-prices -- --apply # live repair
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

// `npm run … -- --apply` appends the flag to the trailing `rm`, so prefer an env
// var: `APPLY=1 npm run bsl:repair-zero-prices`.
const APPLY = process.env.APPLY === '1' || process.argv.includes('--apply');
const CHUNK_SIZE = 50;

async function siteTruth(barcode: string): Promise<{ price: number; stock: number } | null> {
  if (!barcode) return null;
  const product = await ProductModel.findOne(
    { $or: [{ 'variants.barcode': barcode }, { 'variants.sku': barcode }] },
    { variants: 1 },
  ).lean();
  const sv = product?.variants?.find((v: any) => v?.barcode === barcode || v?.sku === barcode);
  const price = Math.floor(Number(sv?.price?.amount ?? 0));
  if (!(price > 0)) return null;
  const stock = Math.max(0, Math.floor(Number(sv?.inventory?.quantity ?? 0)) || 0);
  return { price, stock };
}

type Group = {
  bslProductId: number;
  variants: { id: number; primary_price: number; stock: number }[];
  product?: { primary_price: number; stock: number };
  cache: { _id: any; price: number; stock: number }[];
};

async function main() {
  await connectMongoose();

  const zeros = await BslVariantModel.find({
    $or: [{ price: { $lte: 0 } }, { price: { $exists: false } }, { price: null }],
  })
    .lean()
    .exec();

  const groups = new Map<number, Group>();
  let skippedNoSite = 0;
  let fixable = 0;

  for (const z of zeros) {
    const bslProductId = Number((z as any).bslProductId);
    const barcode = String((z as any).barcode ?? '').trim();
    if (!bslProductId) continue;
    const truth = await siteTruth(barcode);
    if (!truth) {
      skippedNoSite += 1;
      continue;
    }
    fixable += 1;
    const priceRial = Math.round(truth.price * 10);
    let g = groups.get(bslProductId);
    if (!g) {
      g = { bslProductId, variants: [], cache: [] };
      groups.set(bslProductId, g);
    }
    if ((z as any).bslVariantId) {
      g.variants.push({
        id: Number((z as any).bslVariantId),
        primary_price: priceRial,
        stock: truth.stock,
      });
    } else {
      g.product = { primary_price: priceRial, stock: truth.stock };
    }
    g.cache.push({ _id: (z as any)._id, price: truth.price, stock: truth.stock });
  }

  console.log(`\nZero/invalid cached prices: ${zeros.length}`);
  console.log(`  Fixable (valid site price): ${fixable} across ${groups.size} Basalam products`);
  console.log(`  Skipped (no site price):    ${skippedNoSite}`);

  if (!APPLY) {
    console.log('\nDRY-RUN — nothing was pushed. Re-run with `-- --apply` to repair.\n');
    process.exit(0);
  }

  const { headers, vendor_id } = await bslBearerHeader(String((zeros[0] as any).vendorId));

  const list = [...groups.values()];
  let pushed = 0;
  let failedProducts = 0;
  let authBlocked = false;

  for (let start = 0; start < list.length && !authBlocked; start += CHUNK_SIZE) {
    const chunk = list.slice(start, start + CHUNK_SIZE);
    const data = chunk.map((g) => {
      const entry: any = { id: g.bslProductId, status: BSL_PRODUCT_STATUS.PUBLISHED };
      if (g.variants.length) {
        entry.variants = g.variants.map((v) => ({
          id: v.id,
          primary_price: v.primary_price,
          stock: v.stock,
        }));
      } else if (g.product) {
        entry.primary_price = g.product.primary_price;
        entry.stock = g.product.stock;
      }
      return entry;
    });

    let res: any;
    try {
      res = await PATCH(bslApiRoutes.batch_updates(vendor_id), { data }, headers);
    } catch (err: any) {
      if (err?.status === 401) {
        authBlocked = true;
        console.error('\n401 — توکن باسلام نامعتبر است. توکن جدید ثبت کنید و دوباره اجرا کنید.');
        break;
      }
      failedProducts += chunk.length;
      console.error(
        `chunk ${start}-${start + chunk.length} failed (${err?.status ?? '?'}): ${err?.data?.message ?? err?.message ?? 'unknown'}`,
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
        failedProducts += 1;
        console.error(`  product ${g.bslProductId} rejected: ${failure}`);
        continue;
      }
      pushed += 1;
      for (const c of g.cache) {
        await BslVariantModel.updateOne(
          { _id: c._id },
          { $set: { price: c.price, quantity: c.stock } },
        );
      }
    }

    console.log(
      `  ...${Math.min(start + CHUNK_SIZE, list.length)}/${list.length} products processed`,
    );
    await new Promise((r) => setTimeout(r, 300));
  }

  console.log(`\nDone. Products repaired: ${pushed}   |   failed: ${failedProducts}\n`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
