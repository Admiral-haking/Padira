import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/business/model-access/catalog/Product';
import { logErrorLater } from '@/observability/error-log';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { syncLinkedVariantToServices } from '@/services/sync/service-stock';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';
import {
  getCachedInventoryRiskSummary,
  getInventoryRiskSweepSummary,
  invalidateInventoryRiskSummaryCache,
  notifyInventoryRiskSelection,
  runInventoryRiskSweep,
} from '@/services/inventory/inventory-risk-sweep';

export const runtime = 'nodejs';

function auditActor(req: NextRequest) {
  return {
    id: req.headers.get('x-user-id') ?? undefined,
    phone: req.headers.get('x-user-phone') ?? undefined,
    roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
  };
}

function toLimit(value: string | null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.floor(parsed), 200) : 50;
}

/** What a released variant should go back to advertising: base − reservations. */
async function sellableQuantityForVariant(variantId: string): Promise<number> {
  const product = await ProductModel.findOne(
    { 'variants._id': variantId },
    { 'variants.$': 1 },
  ).lean();
  const inventory = product?.variants?.[0]?.inventory;
  if (!inventory) return 0;
  return computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(inventory),
    reservations: getInventoryReservations(inventory),
  });
}

function serializeRow(
  row: Awaited<ReturnType<typeof getInventoryRiskSweepSummary>>['rows'][number],
) {
  return {
    productId: String(row._id),
    variantId: String(row.variantId),
    title: row.title,
    slug: row.slug,
    sku: row.sku,
    barcode: row.barcode,
    quantity: row.quantity,
    baseQuantity: row.baseQuantity,
    reservedTotal: row.reservedTotal,
    expectedAvailable: row.expectedAvailable,
    overReservedBy: row.overReservedBy,
    riskScore: row.riskScore,
    riskLevel: row.riskScore >= 100 ? 'critical' : 'warning',
    lastStockChangeAt: row.lastStockChangeAt,
    inventoryVersion: row.inventoryVersion,
    frozen: row.frozen === true,
    frozenAt: row.frozenAt,
    frozenReason: row.frozenReason,
  };
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();
    // `countOnly` powers the menu badge: same aggregate, but the rows never
    // cross the wire on every admin navigation.
    const countOnly = req.nextUrl.searchParams.get('countOnly') === '1';
    const summary = await getCachedInventoryRiskSummary(
      countOnly ? 200 : toLimit(req.nextUrl.searchParams.get('limit')),
    );
    return NextResponse.json({
      total: summary.total,
      critical: summary.critical,
      warning: summary.warning,
      rows: countOnly ? [] : summary.rows.map(serializeRow),
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.inventory-risk.get',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'دریافت ریسک‌های موجودی ناموفق بود.');
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'products:write');
    await connectMongoose();
    const body = (await req.json().catch(() => ({}))) as { variantIds?: unknown };
    const variantIds = Array.isArray(body.variantIds)
      ? body.variantIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];

    // With a selection the admin wants those specific rows pushed to Bale now,
    // not a whole re-sweep of everything that happens to be open.
    if (variantIds.length > 0) {
      const notified = await notifyInventoryRiskSelection(variantIds);
      logAuditLater({
        action: 'other',
        entity: 'variant',
        summary: `ارسال گزارش ریسک موجودی برای ${notified.count} تنوع`,
        actor: auditActor(req),
        metadata: { variantIds: variantIds.slice(0, 50), notified: notified.count },
        ...requestContext(req),
      });
      const summary = await getInventoryRiskSweepSummary(100);
      return NextResponse.json({
        ok: true,
        notified: notified.count,
        total: summary.total,
        critical: summary.critical,
        warning: summary.warning,
        rows: summary.rows.map(serializeRow),
      });
    }

    // A manual sweep is exactly the moment an operator expects fresh numbers.
    invalidateInventoryRiskSummaryCache();
    const summary = await runInventoryRiskSweep();
    return NextResponse.json({
      ok: true,
      total: summary.total,
      critical: summary.critical,
      warning: summary.warning,
      rows: summary.rows.map(serializeRow),
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.inventory-risk.run',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'اجرای بررسی ریسک موجودی ناموفق بود.');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requirePermission(req, 'products:write');
    await connectMongoose();
    const body = (await req.json().catch(() => ({}))) as {
      variantId?: unknown;
      variantIds?: unknown;
      frozen?: unknown;
      reason?: unknown;
    };
    const requested = [
      ...(typeof body.variantId === 'string' ? [body.variantId] : []),
      ...(Array.isArray(body.variantIds) ? body.variantIds : []),
    ];
    const variantIds = Array.from(
      new Set(
        requested
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    );
    if (body.frozen === true) {
      return jsonError(
        422,
        'قفل فروش واریانت‌ها غیرفعال است؛ فقط هشدار ریسک ثبت می‌شود و هیچ واریانتی قفل نمی‌شود.',
      );
    }
    if (body.frozen !== false) {
      return jsonError(400, 'برای آزادسازی قفل قدیمی باید frozen=false ارسال شود.');
    }
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 240)
        : 'admin:inventory-risk-unfreeze';

    if (variantIds.length === 0) {
      return jsonError(400, 'شناسه تنوع نامعتبر است.');
    }

    const update = {
      $set: {
        'variants.$.inventory.frozen': false,
        'variants.$.inventory.frozenReason': reason,
        'variants.$.inventory.lastStockChangeAt': new Date(),
        'variants.$.inventory.lastStockChangeReason': reason,
      },
      $unset: { 'variants.$.inventory.frozenAt': '' },
      $inc: { 'variants.$.inventory.inventoryVersion': 1 },
    };

    // One update per variant: the positional `$` operator can only target a
    // single matched array element. This endpoint is now a legacy-unlock path;
    // there is deliberately no matching branch that can create a new lock.
    let changed = 0;
    const touched: { variantId: string; barcode?: string }[] = [];
    for (const variantId of variantIds) {
      const result = await ProductModel.updateOne({ 'variants._id': variantId }, update).exec();
      if (result.matchedCount === 0) continue;
      changed += 1;
      const product = await ProductModel.findOne(
        { 'variants._id': variantId },
        { 'variants.$': 1 },
      ).lean();
      const variant = product?.variants?.[0];
      touched.push({
        variantId,
        barcode: variant?.barcode || variant?.sku || undefined,
      });
    }

    if (changed === 0) {
      return jsonError(404, 'تنوع پیدا نشد.');
    }

    // Release the old local flag and publish the current sellable quantity
    // through the normal outbox path. Risk analysis itself never calls this
    // endpoint and never changes the storefront sellability.
    const pushErrors: string[] = [];
    let pushed = 0;
    for (const row of touched) {
      try {
        const summary = await syncLinkedVariantToServices(
          row.variantId,
          row.barcode,
          { stock: await sellableQuantityForVariant(row.variantId) },
          { allowSnapp: true },
        );
        if (summary.failed > 0) pushErrors.push(...summary.errors);
        else if (summary.attempted > 0) pushed += 1;
      } catch (error) {
        pushErrors.push(error instanceof Error ? error.message : 'ارسال به مارکت‌پلیس ناموفق بود.');
      }
    }

    logAuditLater({
      action: 'update',
      entity: 'variant',
      entityId: variantIds.length === 1 ? variantIds[0] : undefined,
      summary: `آزادسازی قفل قدیمی موجودی برای ${changed} تنوع`,
      actor: auditActor(req),
      changes: [{ field: 'inventory.frozen', after: false }],
      metadata: {
        reason,
        variantIds: variantIds.slice(0, 50),
        changed,
        pushed,
        pushErrors: pushErrors.slice(0, 5),
      },
      severity: 'high',
      ...requestContext(req),
    });

    // Releasing a legacy flag changes what the badge and the list show right
    // now, so the cached summary cannot survive this write.
    invalidateInventoryRiskSummaryCache();
    const summary = await getInventoryRiskSweepSummary(100);
    return NextResponse.json({
      ok: true,
      frozen: false,
      changed,
      pushed,
      pushErrors: Array.from(new Set(pushErrors)).slice(0, 5),
      rows: summary.rows.map(serializeRow),
      total: summary.total,
      critical: summary.critical,
      warning: summary.warning,
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.inventory-risk.release-legacy-freeze',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'آزادسازی قفل قدیمی موجودی ناموفق بود.');
  }
}
