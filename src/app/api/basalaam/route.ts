import BslVariantModel from '@/business/model-access/basalaam/variants';
import { bslGetVendorStatus } from '@/services/basalaam/auth';
import { bslVariantSkuUpdate, bslVariantUpdate } from '@/services/basalaam/updateVarinat';
import ProductModel from '@/business/model-access/catalog/Product';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { getVendors } from '@/services/settings/vendorService';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { resolveMarketplaceStockCeiling } from '@/services/inventory/marketplace-stock-policy';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  await requirePermission(req, 'products:write');
  await connectMongoose();
  const vendors = await getVendors('basalaam');
  const response: Record<string, any> = {};

  for (let index = 0; index < vendors.length; index++) {
    const vendorId = vendors[index];
    try {
      response[vendorId] = await bslGetVendorStatus(vendorId);
    } catch (err: any) {
      response[vendorId] = { status: 'خطا', desc: err?.message || 'خطا در بررسی وضعیت' };
    }
  }
  return NextResponse.json(response);
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  await requirePermission(req, 'products:write');
  await connectMongoose();
  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const vendorId = typeof payload?.vendorId === 'string' ? payload.vendorId.trim() : '';
  const barcode = typeof payload?.barcode === 'string' ? payload.barcode.trim() : '';
  const bslProductId = Number(payload?.product_id);
  const bslVariantIdRaw = Number(payload?.variant_id);
  const bslVariantId =
    Number.isFinite(bslVariantIdRaw) && bslVariantIdRaw > 0 ? bslVariantIdRaw : null;

  if (!vendorId || !barcode || !Number.isFinite(bslProductId) || bslProductId <= 0) {
    return jsonError(400, 'Invalid payload');
  }

  try {
    // Update BSL API sku — non-critical; DB link is updated regardless
    try {
      await bslVariantSkuUpdate(vendorId, barcode, bslProductId, bslVariantId ?? 0);
    } catch (bslErr: any) {
      console.warn('[BSL link] bslVariantSkuUpdate failed (non-fatal):', bslErr?.message);
    }

    const product = await ProductModel.findOne({
      $or: [{ 'variants.barcode': barcode }, { 'variants.sku': barcode }],
    })
      .select({ variants: 1 })
      .exec();

    const matchedVariant = product?.variants.find(
      (variant) => variant.barcode === barcode || variant.sku === barcode,
    );
    const siteStock = matchedVariant?._id
      ? (
          await resolveMarketplaceStockCeiling({
            variantId: matchedVariant._id,
            barcode: matchedVariant.barcode || barcode,
          })
        ).ceiling
      : 0;

    await BslVariantModel.updateOne(
      {
        vendorId,
        bslProductId,
        ...(bslVariantId === null ? { bslVariantId: null } : { bslVariantId }),
      },
      {
        $set: {
          barcode,
          sku: barcode,
          ...(product?._id ? { productId: product._id } : {}),
          ...(matchedVariant?._id ? { variantId: matchedVariant._id } : {}),
          quantity: siteStock,
        },
      },
      { upsert: true },
    );

    if (matchedVariant?._id) {
      await bslVariantUpdate(vendorId, barcode, siteStock);
    }

    logAuditLater({
      action: 'update',
      entity: 'basalaamVariant',
      entityId: bslVariantId === null ? String(bslProductId) : String(bslVariantId),
      entityLabel: barcode,
      summary: 'اتصال/به‌روزرسانی تنوع باسلام',
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      changes: [
        { field: 'barcode', after: barcode },
        { field: 'quantity', after: siteStock },
      ],
      severity: 'high',
      metadata: { vendorId, bslProductId, bslVariantId, synced: Boolean(matchedVariant?._id) },
      ...requestContext(req),
    });

    return NextResponse.json({ status: 'ok', synced: Boolean(matchedVariant?._id), siteStock });
  } catch (err: any) {
    const status = err?.code === 'BSL_TOKEN_NOT_FOUND' ? 401 : err?.status || 500;
    return NextResponse.json({ error: err?.message || 'خطا در به‌روزرسانی' }, { status });
  }
}
