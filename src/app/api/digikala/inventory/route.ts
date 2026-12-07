import { getDgkInventory } from '@/services/digikala/inventory';
import {
  updateDgkActivationById,
  updateDgkVariantStockById,
} from '@/services/digikala/veriant-update';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import {
  marketplaceStockPolicyMessage,
  resolveMarketplaceStockCeiling,
} from '@/services/inventory/marketplace-stock-policy';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  await requirePermission(req, 'products:write');
  await connectMongoose();

  const url = new URL(req.url);
  const vendorId = url.searchParams.get('vendorId');
  const pageParam = url.searchParams.get('page');

  const page = pageParam ? Number(pageParam) : 1;
  if (!vendorId) return NextResponse.json({ error: 'vendorId is needed' }, { status: 400 });

  try {
    const res = await getDgkInventory(vendorId, page);

    const response = NextResponse.json(res);
    response.headers.set('Cache-Control', 'private, max-age=30, stale-while-revalidate=60');
    return response;
  } catch (err) {
    console.error('Failed to load Digikala inventory', { vendorId, page }, err);
    logErrorLater({
      category: 'marketplace',
      source: 'digikala.inventory',
      error: err,
      statusCode: 502,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: { vendorId, page },
    });
    return jsonError(502, 'Digikala inventory could not be loaded');
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  await requirePermission(req, 'products:write');
  await connectMongoose();

  let payload: { vendorId?: string; dgkVariantId?: number; stock?: number };
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const vendorId = typeof payload.vendorId === 'string' ? payload.vendorId.trim() : '';
  const dgkVariantId = Number(payload.dgkVariantId);
  const stock = Number(payload.stock);

  if (!vendorId) return jsonError(400, 'vendorId is needed');
  if (!Number.isFinite(dgkVariantId) || dgkVariantId <= 0)
    return jsonError(400, 'dgkVariantId is needed');
  if (!Number.isFinite(stock) || stock < 0) return jsonError(400, 'stock is invalid');

  try {
    if (stock > 0) {
      const listing = await DgkVariantModel.findOne(
        { vendorId, dgkVariantId: Math.floor(dgkVariantId) },
        { variantId: 1, barcode: 1 },
      ).lean();
      if (!listing) return jsonError(404, 'تنوع دیجی‌کالا پیدا نشد');
      let site;
      try {
        site = await resolveMarketplaceStockCeiling({
          variantId: listing.variantId,
          barcode: listing.barcode,
        });
      } catch (error) {
        return jsonError(400, marketplaceStockPolicyMessage(error));
      }
      if (stock > site.ceiling) {
        return jsonError(400, `موجودی از سقف امن سایت (${site.ceiling}) بیشتر است.`);
      }
    }
    const resolvedDgkVariantId = Math.floor(dgkVariantId);
    let result: unknown;
    if (Math.floor(stock) === 0) {
      // Digikala rejects seller_stock=0 for an active listing. Zero means
      // unavailable on the marketplace: deactivate it and clear our cache.
      await updateDgkActivationById(vendorId, resolvedDgkVariantId, false);
      await DgkVariantModel.updateMany(
        { vendorId, dgkVariantId: resolvedDgkVariantId },
        {
          $set: {
            active: false,
            quantity: 0,
            lastIntendedSellerStock: 0,
            lastStockPushedAt: new Date(),
          },
        },
      );
      result = { ok: true, stock: 0, active: false, deactivated: true };
    } else {
      result = await updateDgkVariantStockById(vendorId, resolvedDgkVariantId, Math.floor(stock));
    }
    logAuditLater({
      action: 'update',
      entity: 'digikalaInventory',
      entityId: String(resolvedDgkVariantId),
      entityLabel: String(resolvedDgkVariantId),
      summary: 'تغییر موجودی دیجی‌کالا',
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      changes: [{ field: 'stock', after: Math.floor(stock) }],
      severity: 'high',
      metadata: { vendorId, dgkVariantId: resolvedDgkVariantId },
      ...requestContext(req),
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update Digikala stock';
    logErrorLater({
      category: 'marketplace',
      source: 'digikala.inventory.update',
      error: err,
      statusCode: 400,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: { vendorId, dgkVariantId, stock },
    });
    return jsonError(400, message);
  }
}
