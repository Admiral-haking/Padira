import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { z } from 'zod';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { StockNotificationModel } from '@/business/model-access/notifications/StockNotification';
import { notifyProductRestocked } from '@/services/notifications/stockNotificationService';
import { logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

const STATUSES = new Set(['pending', 'notified', 'cancelled']);

function csvCell(value: unknown): string {
  const text =
    value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(items: Array<Record<string, unknown>>): string {
  const headers = [
    'createdAt',
    'kind',
    'productTitle',
    'productSlug',
    'phone',
    'targetPrice',
    'lastKnownPrice',
    'status',
    'notifiedAt',
  ];
  return [
    headers.join(','),
    ...items.map((item) => headers.map((header) => csvCell(item[header])).join(',')),
  ].join('\n');
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();

    const url = new URL(req.url);
    const status = url.searchParams.get('status')?.trim();
    const query: Record<string, unknown> = {};
    if (status && STATUSES.has(status)) {
      query.status = status;
    }

    if (url.searchParams.get('export') === 'csv') {
      const rows = await StockNotificationModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(5000)
        .lean();
      const csv = toCsv(
        rows.map((row) => ({
          createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
          kind: row.kind ?? 'stock',
          productTitle: row.productTitle ?? '',
          productSlug: row.productSlug,
          phone: row.phone,
          targetPrice: row.targetPrice ?? '',
          lastKnownPrice: row.lastKnownPrice ?? '',
          status: row.status,
          notifiedAt: row.notifiedAt instanceof Date ? row.notifiedAt.toISOString() : '',
        })),
      );
      return new NextResponse(`﻿${csv}`, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="stock-notifications.csv"',
        },
      });
    }

    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const limit = Math.max(10, Math.min(100, Number(url.searchParams.get('limit') ?? 25) || 25));
    const skip = (page - 1) * limit;

    const [items, total, pending] = await Promise.all([
      StockNotificationModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StockNotificationModel.countDocuments(query).exec(),
      StockNotificationModel.countDocuments({ status: 'pending' }).exec(),
    ]);

    return NextResponse.json({
      data: { items, total, page, limit, pendingTotal: pending },
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('admin stock-notifications list failed', error);
    return jsonError(500, 'Failed to list stock notifications');
  }
}

const sendSchema = z.object({
  productId: z
    .string()
    .trim()
    .refine((value) => Types.ObjectId.isValid(value), 'invalid_product'),
});

// Manually notify everyone waiting on a product (e.g. after a re-stock the
// auto-hook didn't cover). Reuses the same send-and-mark logic.
export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'products:write');

    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return jsonError(400, 'invalid_body');
    }
    const parsed = sendSchema.safeParse(payload);
    if (!parsed.success) {
      return jsonError(400, 'invalid_product');
    }

    const result = await notifyProductRestocked({ productId: parsed.data.productId });

    logAuditLater({
      action: 'other',
      entity: 'stock-notification',
      summary: `ارسال دستی اطلاع موجودی (${result.notified} پیامک)`,
      severity: 'low',
      metadata: { productId: parsed.data.productId, notified: result.notified },
      ...requestContext(req),
    });

    return NextResponse.json({ data: { notified: result.notified } });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('admin stock-notifications manual send failed', error);
    return jsonError(500, 'Failed to send notifications');
  }
}
