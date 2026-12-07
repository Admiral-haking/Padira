import { NextRequest, NextResponse } from 'next/server';

import { connectMongoose } from '@/lib/mongoose';
import { requirePermission, HttpError } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { toMarketplaceStockQuantity } from '@/lib/inventory-state';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import ProductModel from '@/business/model-access/catalog/Product';
import { bslGetProduct } from '@/services/basalaam/core';
import { bslBearerHeader } from '@/services/basalaam/auth';
import { PATCH } from '@/services/http/client';
import { bslApiRoutes, BSL_PRODUCT_STATUS } from '@/basalaam/constants/route';

export const runtime = 'nodejs';

/**
 * GET /api/basalaam/debug?vendorId=...&barcode=...
 *
 * End-to-end ground truth for ONE linked variant so we can see exactly where
 * price / archive break: the site price+stock, our cached Basalam record, and
 * the LIVE Basalam product (its status + every variation's primary_price / price
 * / stock — including the unit Basalam actually returns).
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission(req, 'products:write');
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message);
    throw err;
  }

  const url = new URL(req.url);
  const vendorId = url.searchParams.get('vendorId')?.trim();
  const barcode = url.searchParams.get('barcode')?.trim();
  if (!vendorId || !barcode) return jsonError(400, 'vendorId و barcode لازم است');

  await connectMongoose();

  const dbRecords = await BslVariantModel.find({ vendorId, barcode }).lean();

  // Site variant (price تومان + stock) linked to this barcode.
  const siteProduct = await ProductModel.findOne(
    { $or: [{ 'variants.barcode': barcode }, { 'variants.sku': barcode }] },
    { 'variants.$': 1, title: 1 },
  ).lean();
  const sv = siteProduct?.variants?.[0];
  const site = sv
    ? {
        title: siteProduct?.title,
        priceAmount: sv.price?.amount,
        stock: sv.inventory?.quantity,
      }
    : null;

  // Live Basalam product(s) behind the cached record(s).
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
      live.push({
        id: pid,
        error: err?.data?.message ?? err?.message ?? err?.status ?? String(err),
      });
    }
  }

  // Optional LIVE test: ?action=test → actually un-archive + push price/stock for
  // this one product and return the raw Basalam responses/errors. Use to capture
  // the exact 422 body and confirm the fix on a single item before bulk-running.
  let test: any = undefined;
  if (url.searchParams.get('action') === 'test' && site && dbRecords.length) {
    test = {};
    try {
      const { headers, vendor_id } = await bslBearerHeader(vendorId);
      // ریال: site price (تومان) ×10. One batch-update per product: un-archive +
      // price + stock together, returns per-product has_error/error_message.
      const priceRial = Math.round((Number(site.priceAmount) || 0) * 10);
      const stock = toMarketplaceStockQuantity(site.stock);

      const byProduct = new Map<number, any>();
      for (const rec of dbRecords) {
        if (!byProduct.has(rec.bslProductId)) {
          byProduct.set(rec.bslProductId, {
            id: rec.bslProductId,
            status: BSL_PRODUCT_STATUS.PUBLISHED,
          });
        }
        const entry = byProduct.get(rec.bslProductId);
        if (rec.bslVariantId) {
          (entry.variants ||= []).push({
            id: rec.bslVariantId,
            primary_price: priceRial,
            stock,
          });
        } else {
          entry.primary_price = priceRial;
          entry.stock = stock;
        }
      }
      const data = [...byProduct.values()];

      try {
        const res = await PATCH(bslApiRoutes.batch_updates(vendor_id), { data }, headers);
        test = { ok: true, sent: { data }, response: res };
      } catch (err: any) {
        test = { ok: false, sent: { data }, status: err?.status, body: err?.data ?? err?.message };
      }
    } catch (err: any) {
      test.error = err?.data ?? err?.message ?? String(err);
    }
  }

  return NextResponse.json({
    vendorId,
    barcode,
    site,
    db: dbRecords.map((r) => ({
      bslProductId: r.bslProductId,
      bslVariantId: r.bslVariantId,
      price: r.price,
      quantity: r.quantity,
      sku: r.sku,
      linked: Boolean(r.variantId),
    })),
    live,
    test,
  });
}
