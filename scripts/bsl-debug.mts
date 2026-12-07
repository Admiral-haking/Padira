/**
 * One-off Basalam diagnostic for a single linked variant.
 *
 * Shows ground truth so we can see exactly where price / archive break: the site
 * price+stock (تومان), our cached Basalam record, and the LIVE Basalam product
 * (status + each variation's primary_price / price / stock — i.e. the unit
 * Basalam actually returns).
 *
 * With --test it ALSO performs the real fix for that one product via the official
 * bulk-update endpoint (un-archive + price + stock) and prints Basalam's
 * per-product { has_error, error_message }.
 *
 * Run (read-only):
 *   npm run bsl:debug -- <vendorId> <barcode>
 * Live single-item test (actually pushes for that one product):
 *   npm run bsl:debug -- <vendorId> <barcode> --test
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import { toMarketplaceStockQuantity } from '@/lib/inventory-state';
import BslVariantModel from '@/models/basalaam/variants';
import DgkVariantModel from '@/models/digikala/variants';
import ProductModel from '@/models/catalog/Product';
import { bslGetProduct } from '@/services/basalaam/core';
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

// `npm run … -- a b` appends args to the trailing `rm` in the script, not to
// node, so prefer env vars: `BSL_VENDOR="پادیرا" BSL_BARCODE=001-... npm run bsl:debug`.
const args = process.argv.slice(2).filter((a) => a !== '--');
const TEST = args.includes('--test') || process.env.BSL_TEST === '1';
const positional = args.filter((a) => !a.startsWith('--'));
const vendorId = positional[0] ?? process.env.BSL_VENDOR;
const barcode = positional[1] ?? process.env.BSL_BARCODE;

async function main() {
  await connectMongoose();

  if (!vendorId) {
    const vendors = await BslVariantModel.distinct('vendorId');
    console.log(
      JSON.stringify(
        { usage: 'npm run bsl:debug -- <vendorId> [<barcode>] [--test]', vendors },
        null,
        2,
      ),
    );
    process.exit(0);
  }

  // No barcode → list a few linked candidates for this vendor and exit.
  if (!barcode) {
    const candidates = await BslVariantModel.find(
      { vendorId, variantId: { $ne: null } },
      { barcode: 1, bslProductId: 1, bslVariantId: 1, price: 1, quantity: 1, displayName: 1 },
    )
      .limit(15)
      .lean();
    console.log(JSON.stringify({ vendorId, candidates }, null, 2));
    process.exit(0);
  }

  const siteProduct = await ProductModel.findOne(
    { $or: [{ 'variants.barcode': barcode }, { 'variants.sku': barcode }] },
    { variants: 1, title: 1 },
  ).lean();
  const sv = siteProduct?.variants?.find((v: any) => v.barcode === barcode || v.sku === barcode);
  const site = sv
    ? {
        title: siteProduct?.title,
        priceAmount: sv.price?.amount,
        stock: sv.inventory?.quantity,
        baseQuantity: sv.inventory?.baseQuantity,
        reservations: sv.inventory?.reservations,
      }
    : null;

  // Find Basalam records linked by barcode OR by this site variant's _id — the
  // over-linking case attaches several bsl records to one site variantId while
  // their own barcode is something else (e.g. dkp-*), so a barcode-only lookup
  // misses them.
  const linkOr: any[] = [{ barcode }];
  if (sv?._id) linkOr.push({ variantId: sv._id });
  const dbRecords = await BslVariantModel.find({ vendorId, $or: linkOr }).lean();
  const dgkRecords = sv?._id
    ? await DgkVariantModel.find(
        { $or: [{ variantId: sv._id }, { barcode }] },
        { vendorId: 1, barcode: 1, sellerReservation: 1, digikalaReservation: 1 },
      ).lean()
    : [];

  const productIds = [...new Set(dbRecords.map((r) => r.bslProductId).filter(Boolean))];
  const live: any[] = [];
  for (const pid of productIds) {
    try {
      const p: any = await bslGetProduct(vendorId, pid);
      live.push({
        id: p?.id,
        status: p?.status,
        published: p?.published,
        price: p?.price,
        primary_price: p?.primary_price,
        inventory: p?.inventory,
        variants: (p?.variant ?? []).map((v: any) => ({
          id: v?.id,
          sku: v?.sku,
          price: v?.price,
          primary_price: v?.primary_price,
          stock: v?.stock,
        })),
      });
    } catch (err: any) {
      live.push({ id: pid, error: err?.data ?? err?.message ?? String(err) });
    }
  }

  let test: any;
  if (TEST && site && dbRecords.length) {
    const { headers, vendor_id } = await bslBearerHeader(vendorId);
    const priceRial = Math.round((Number(site.priceAmount) || 0) * 10);
    const digikalaReserved = dgkRecords.reduce(
      (total, row: any) =>
        total +
        Math.max(0, Number(row.digikalaReservation) || 0) +
        Math.max(0, Number(row.sellerReservation) || 0),
      0,
    );
    const stock = toMarketplaceStockQuantity(Math.max(0, Number(site.stock) - digikalaReserved));
    const byProduct = new Map<number, any>();
    for (const rec of dbRecords) {
      if (!byProduct.has(rec.bslProductId))
        byProduct.set(rec.bslProductId, {
          id: rec.bslProductId,
          status: BSL_PRODUCT_STATUS.PUBLISHED,
        });
      const e = byProduct.get(rec.bslProductId);
      if (rec.bslVariantId)
        (e.variants ||= []).push({ id: rec.bslVariantId, primary_price: priceRial, stock });
      else {
        e.primary_price = priceRial;
        e.stock = stock;
      }
    }
    const data = [...byProduct.values()];
    test = {};
    // A) official bulk endpoint
    try {
      const res = await PATCH(bslApiRoutes.batch_updates(vendor_id), { data }, headers);
      test.batchUpdates = { ok: true, sent: { data }, response: res };
    } catch (err: any) {
      test.batchUpdates = { ok: false, status: err?.status, body: err?.data ?? err?.message };
    }
    // B) per-variation PATCH (the path that historically changed prices)
    const rec0 = dbRecords[0];
    const vbody: any = { primary_price: priceRial, stock };
    try {
      const res = await PATCH(
        bslApiRoutes.patch_product(rec0.bslProductId, rec0.bslVariantId),
        vbody,
        headers,
      );
      test.variationPatch = { ok: true, sent: vbody, response: res };
    } catch (err: any) {
      test.variationPatch = { ok: false, status: err?.status, body: err?.data ?? err?.message };
    }
    // C) product-level PATCH (no variation id): price + stock + status together
    const pbody: any = { primary_price: priceRial, stock, status: BSL_PRODUCT_STATUS.PUBLISHED };
    try {
      const res = await PATCH(bslApiRoutes.patch_product(rec0.bslProductId), pbody, headers);
      test.productPatch = { ok: true, sent: pbody, response: res };
    } catch (err: any) {
      test.productPatch = { ok: false, status: err?.status, body: err?.data ?? err?.message };
    }
  }

  console.log(
    JSON.stringify(
      {
        vendorId,
        barcode,
        site,
        expectedBasalamStock: site
          ? Math.max(
              0,
              Number(site.stock) -
                dgkRecords.reduce(
                  (total, row: any) =>
                    total +
                    Math.max(0, Number(row.digikalaReservation) || 0) +
                    Math.max(0, Number(row.sellerReservation) || 0),
                  0,
                ),
            )
          : null,
        dgk: dgkRecords,
        db: dbRecords.map((r) => ({
          bslProductId: r.bslProductId,
          bslVariantId: r.bslVariantId,
          price: r.price,
          quantity: r.quantity,
          linked: Boolean(r.variantId),
        })),
        live,
        test,
      },
      null,
      2,
    ),
  );

  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
