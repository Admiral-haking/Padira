import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import ProductModel from '@/business/model-access/catalog/Product';
import MarketplaceInventoryMovementModel from '@/business/model-access/inventory/MarketplaceInventoryMovement';
import { AuditLogModel } from '@/business/model-access/observability/AuditLog';
import { ErrorLogModel } from '@/business/model-access/observability/ErrorLog';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import {
  normalizeAlertEvent,
  normalizeAuditEvent,
  normalizeMovementEvent,
  sortTimelineDesc,
} from '@/services/inventory/inventory-event-timeline';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ variantId: string }> };

const EVENT_TYPES = ['movement', 'audit', 'alert'] as const;
type EventType = (typeof EVENT_TYPES)[number];

function toLimit(value: string | null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.floor(parsed), 150) : 40;
}

/** Cursor is the `at` of the last delivered event; anything older comes next. */
function toCursor(value: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : undefined;
}

function toTypes(value: string | null): EventType[] {
  if (!value) return [...EVENT_TYPES];
  const requested = value
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is EventType => EVENT_TYPES.includes(item as EventType));
  return requested.length ? requested : [...EVENT_TYPES];
}

export async function GET(req: NextRequest, context: RouteContext) {
  const { variantId } = await context.params;
  if (!Types.ObjectId.isValid(variantId)) return jsonError(400, 'شناسه تنوع معتبر نیست.');

  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();

    const limit = toLimit(req.nextUrl.searchParams.get('limit'));
    const cursor = toCursor(req.nextUrl.searchParams.get('before'));
    const types = toTypes(req.nextUrl.searchParams.get('types'));
    const olderThan = cursor ? { createdAt: { $lt: cursor } } : {};
    const objectId = new Types.ObjectId(variantId);
    const product = await ProductModel.findOne(
      { 'variants._id': objectId },
      {
        title: 1,
        slug: 1,
        'variants.$': 1,
      },
    )
      .lean()
      .exec();
    const variant = product?.variants?.[0];
    if (!variant) return jsonError(404, 'تنوع کالا پیدا نشد.');

    const barcode = String(variant.barcode || '').trim();
    const sku = String(variant.sku || '').trim();
    const errorMetadataMatches: Record<string, unknown>[] = [
      { 'metadata.variantId': variantId },
      { 'metadata.entityId': variantId },
    ];
    if (barcode)
      errorMetadataMatches.push(
        { 'metadata.variantBarcode': barcode },
        { 'metadata.barcode': barcode },
      );
    if (sku) errorMetadataMatches.push({ 'metadata.sku': sku });

    // Each source is capped at `limit` because the merge below keeps only the
    // newest `limit` rows overall — one very chatty source can never starve the
    // others out of the page.
    const [movements, audits, alerts] = await Promise.all([
      types.includes('movement')
        ? MarketplaceInventoryMovementModel.find({
            'adjustments.variantId': objectId,
            ...olderThan,
          })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean()
            .exec()
        : [],
      types.includes('audit')
        ? AuditLogModel.find({
            $or: [
              { entity: 'variant', entityId: variantId },
              { 'metadata.variantId': variantId },
              ...(barcode
                ? [{ 'metadata.variantBarcode': barcode }, { 'metadata.barcode': barcode }]
                : []),
            ],
            ...olderThan,
          })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean()
            .exec()
        : [],
      types.includes('alert')
        ? ErrorLogModel.find({
            category: 'inventory',
            $or: errorMetadataMatches,
            ...olderThan,
          })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean()
            .exec()
        : [],
    ]);

    const merged = sortTimelineDesc([
      ...movements.map((movement) => normalizeMovementEvent(movement, variantId)),
      ...audits.map((audit) => normalizeAuditEvent(audit)),
      ...alerts.map((alert) => normalizeAlertEvent(alert)),
    ]);
    const events = merged.slice(0, limit);
    // Only claim there is more when a source actually filled its own page, or a
    // merged row got trimmed — otherwise "load more" would spin on an empty set.
    const hasMore =
      merged.length > events.length ||
      movements.length === limit ||
      audits.length === limit ||
      alerts.length === limit;

    return NextResponse.json({
      variant: {
        variantId,
        productId: String(product._id),
        title: product.title,
        slug: product.slug,
        sku,
        barcode,
        inventory: variant.inventory,
      },
      events,
      nextCursor: hasMore && events.length ? events[events.length - 1].at : null,
      counts: {
        movements: movements.length,
        audits: audits.length,
        alerts: alerts.length,
      },
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.inventory-events.get',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: { variantId },
    });
    return jsonError(500, 'دریافت تاریخچه موجودی ناموفق بود.');
  }
}
