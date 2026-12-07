/**
 * Match Basalam items that were imported from Digikala (barcode
 * `dkp-{seller}-{dgkProductId}[-{dgkVariantId}]`) against our Digikala mirror,
 * then repair their zeroed price from the Digikala price.
 *
 * These items have no Holoo/site barcode, so the site-price repair skips them —
 * but their Digikala product/variant ids are embedded in the barcode, and we
 * already cache every Digikala variant (price تومان, stock) in DgkVariantModel.
 * For each match we:
 *   - push the Digikala price (×10 → ریال) + stock + un-archive to Basalam via
 *     batch-updates (chunked, continue_on_error), and
 *   - link the Basalam record to the Digikala variant's site variant/product and
 *     cache the price/stock locally.
 *
 * DRY-RUN by default. Pass --apply to push + link.
 *
 *   npm run bsl:match-digikala            # preview
 *   npm run bsl:match-digikala -- --apply # repair + link
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import BslVariantModel from '@/models/basalaam/variants';
import DgkVariantModel from '@/models/digikala/variants';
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

// `npm run … -- --apply` appends the flag to the trailing `rm` in the script, so
// read an env var instead: `APPLY=1 npm run bsl:match-digikala`.
const APPLY = process.env.APPLY === '1' || process.argv.includes('--apply');
const CHUNK_SIZE = 50;

/** dkp-{seller}-{dgkProductId}[-{dgkVariantId}] */
function parseDkp(barcode: string): { dgkProductId: number; dgkVariantId?: number } | null {
  const m = barcode.match(/^dkp-\d+-(\d+)(?:-(\d+))?$/);
  if (!m) return null;
  return { dgkProductId: Number(m[1]), dgkVariantId: m[2] ? Number(m[2]) : undefined };
}

type Group = {
  bslProductId: number;
  variants: { id: number; primary_price: number; stock: number }[];
  product?: { primary_price: number; stock: number };
  cache: { _id: any; price: number; stock: number; variantId: any; productId: any }[];
};

async function main() {
  await connectMongoose();

  const zeros = await BslVariantModel.find({
    $or: [{ price: { $lte: 0 } }, { price: { $exists: false } }, { price: null }],
  })
    .lean()
    .exec();

  let notDkp = 0;
  let unmatched = 0;
  let variantMissing = 0;
  let matchedNoPrice = 0;
  let matched = 0;
  let uniformMatched = 0;
  let matchedNoSiteLink = 0;
  let ambiguous = 0;
  const groups = new Map<number, Group>();

  for (const z of zeros) {
    const barcode = String((z as any).barcode ?? '').trim();
    const parsed = parseDkp(barcode);
    if (!parsed) {
      notDkp += 1;
      continue;
    }

    let dgk: any = null;
    if (parsed.dgkVariantId) {
      // Barcode carries an exact Digikala variant id → match ONLY that. If it's
      // not in our mirror we do NOT fall back to the product (its other variants
      // would give the wrong price); count it separately so we can see how big
      // the "mirror is missing this variant" gap is.
      dgk = await DgkVariantModel.findOne({ dgkVariantId: parsed.dgkVariantId }).lean();
      if (!dgk) {
        variantMissing += 1;
        continue;
      }
    } else {
      // No variant in the barcode. One variant → use it. Many variants → still
      // safe FOR PRICE when they all share a single positive price (common on
      // Digikala: same product, different sizes, identical price); use that price
      // and the summed stock. Different prices → genuinely ambiguous, skip.
      const byProduct = await DgkVariantModel.find({ dgkProductId: parsed.dgkProductId }).lean();
      if (byProduct.length === 1) {
        dgk = byProduct[0];
      } else if (byProduct.length > 1) {
        const prices = new Set(byProduct.map((v) => Math.floor(Number(v.price ?? 0))));
        const onlyPrice = prices.size === 1 ? [...prices][0] : null;
        if (onlyPrice && onlyPrice > 0) {
          const totalStock = byProduct.reduce(
            (sum, v) => sum + Math.max(0, Math.floor(Number(v.quantity ?? 0)) || 0),
            0,
          );
          // Synthesize a match carrying the shared price + summed stock; link to
          // the first variant's site product (best effort).
          dgk = {
            price: onlyPrice,
            quantity: totalStock,
            variantId: byProduct[0].variantId ?? null,
            productId: byProduct[0].productId ?? null,
          };
          uniformMatched += 1;
        } else {
          ambiguous += 1;
          continue;
        }
      } else {
        unmatched += 1;
        continue;
      }
    }

    const price = Math.floor(Number(dgk.price ?? 0));
    if (!(price > 0)) {
      matchedNoPrice += 1;
      continue;
    }

    // Governing rule: a Basalam item may only be (re)published when it is linked
    // to a live SITE variant. A Digikala match that itself has no site variantId
    // is NOT a site link — leave it for bsl:deactivate-unlinked to zero/unpublish
    // instead of republishing an item we can't fulfil from the site.
    if (!dgk.variantId) {
      matchedNoSiteLink += 1;
      continue;
    }
    matched += 1;

    const bslProductId = Number((z as any).bslProductId);
    if (!bslProductId) continue;
    const stock = Math.max(0, Math.floor(Number(dgk.quantity ?? 0)) || 0);
    const priceRial = Math.round(price * 10);
    let g = groups.get(bslProductId);
    if (!g) {
      g = { bslProductId, variants: [], cache: [] };
      groups.set(bslProductId, g);
    }
    if ((z as any).bslVariantId) {
      g.variants.push({ id: Number((z as any).bslVariantId), primary_price: priceRial, stock });
    } else {
      g.product = { primary_price: priceRial, stock };
    }
    g.cache.push({
      _id: (z as any)._id,
      price,
      stock,
      variantId: dgk.variantId ?? null,
      productId: dgk.productId ?? null,
    });
  }

  console.log(`\nZero/invalid cached prices: ${zeros.length}`);
  console.log(`  Matched to Digikala w/ price: ${matched} across ${groups.size} Basalam products`);
  console.log(`    (of which via uniform product price: ${uniformMatched})`);
  console.log(`  Matched but Digikala price 0: ${matchedNoPrice}`);
  console.log(`  Matched but NOT site-linked:  ${matchedNoSiteLink} (left for deactivate)`);
  console.log(`  Variant id not in mirror:     ${variantMissing}`);
  console.log(`  dkp product, prices differ:   ${ambiguous}`);
  console.log(`  dkp barcode, no Digikala row: ${unmatched}`);
  console.log(`  Not a dkp barcode:            ${notDkp}`);

  if (!APPLY) {
    console.log('\nDRY-RUN — nothing pushed/linked. Re-run with `-- --apply`.\n');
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
        const set: Record<string, unknown> = { price: c.price, quantity: c.stock };
        if (c.variantId) set.variantId = c.variantId;
        if (c.productId) set.productId = c.productId;
        await BslVariantModel.updateOne({ _id: c._id }, { $set: set });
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
