import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { NotificationFlowLogModel } from '@/business/model-access/notifications/NotificationFlowLog';

export const runtime = 'nodejs';

const EVENTS = new Set(['order_confirmation', 'shipment_tracking', 'review_request']);
const STATUSES = new Set(['sent', 'skipped', 'failed']);
const CHANNELS = new Set(['sms']);

function csvCell(value: unknown): string {
  const text =
    value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(items: Array<Record<string, unknown>>): string {
  const headers = [
    'createdAt',
    'event',
    'channel',
    'status',
    'recipient',
    'entityType',
    'entityId',
    'reason',
    'dedupeKey',
  ];
  return [
    headers.join(','),
    ...items.map((item) => headers.map((header) => csvCell(item[header])).join(',')),
  ].join('\n');
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'users:read');
    await connectMongoose();

    const url = new URL(req.url);
    const query: Record<string, unknown> = {};

    const event = url.searchParams.get('event')?.trim();
    if (event && EVENTS.has(event)) {
      query.event = event;
    }

    const status = url.searchParams.get('status')?.trim();
    if (status && STATUSES.has(status)) {
      query.status = status;
    }

    const channel = url.searchParams.get('channel')?.trim();
    if (channel && CHANNELS.has(channel)) {
      query.channel = channel;
    }

    if (url.searchParams.get('export') === 'csv') {
      const rows = await NotificationFlowLogModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(5000)
        .lean();
      const csv = toCsv(
        rows.map((row) => ({
          createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
          event: row.event,
          channel: row.channel,
          status: row.status,
          recipient: row.recipient ?? '',
          entityType: row.entityType ?? '',
          entityId: row.entityId ?? '',
          reason: row.reason ?? '',
          dedupeKey: row.dedupeKey ?? '',
        })),
      );
      return new NextResponse(`﻿${csv}`, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="notification-flows.csv"',
        },
      });
    }

    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const limit = Math.max(10, Math.min(100, Number(url.searchParams.get('limit') ?? 25) || 25));
    const skip = (page - 1) * limit;

    const [items, total, sentTotal, failedTotal] = await Promise.all([
      NotificationFlowLogModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      NotificationFlowLogModel.countDocuments(query).exec(),
      NotificationFlowLogModel.countDocuments({ ...query, status: 'sent' }).exec(),
      NotificationFlowLogModel.countDocuments({ ...query, status: 'failed' }).exec(),
    ]);

    return NextResponse.json({
      data: { items, total, page, limit, sentTotal, failedTotal },
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('admin notification-flows list failed', error);
    return jsonError(500, 'Failed to list notification flows');
  }
}
