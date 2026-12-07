import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import {
  ErrorLogModel,
  ensureErrorLogIndexes,
} from '@/business/model-access/observability/ErrorLog';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { buildFlexibleSearchRegex } from '@/utils/text';
import { retryStandaloneSyncJob } from '@/services/sync/worker-control-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const LEVELS = new Set(['error', 'warning', 'info', 'success', 'debug']);
const CATEGORIES = new Set([
  'api',
  'payment',
  'sync',
  'marketplace',
  'ai',
  'system',
  'wms',
  'seo',
  'auth',
  'inventory',
  'shipping',
  'holoo',
]);

function parseBoolean(value: string | null): boolean | undefined {
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  return undefined;
}

function buildQuery(url: URL) {
  const query: Record<string, unknown> = {};
  const level = url.searchParams.get('level');
  const category = url.searchParams.get('category');
  const source = url.searchParams.get('source')?.trim();
  const route = url.searchParams.get('route')?.trim();
  const fingerprint = url.searchParams.get('fingerprint')?.trim();
  const statusCode = Number(url.searchParams.get('statusCode'));
  const userId = url.searchParams.get('userId');
  const requestId = url.searchParams.get('requestId')?.trim();
  const q = url.searchParams.get('q')?.trim();
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  // Keep the read API compatible with the cleanup action and older shared
  // links, which used `resolvedOnly` for the same filter.
  const resolved =
    parseBoolean(url.searchParams.get('resolved')) ??
    parseBoolean(url.searchParams.get('resolvedOnly'));

  if (level && LEVELS.has(level)) query.level = level;
  if (category && CATEGORIES.has(category)) query.category = category;
  const sourceRegex = buildFlexibleSearchRegex(source);
  const routeRegex = buildFlexibleSearchRegex(route);
  const fingerprintRegex = buildFlexibleSearchRegex(fingerprint);
  if (sourceRegex) query.source = sourceRegex;
  if (routeRegex) query.route = routeRegex;
  if (fingerprintRegex) query.fingerprint = fingerprintRegex;
  if (Number.isInteger(statusCode) && statusCode >= 100 && statusCode <= 599) {
    query.statusCode = statusCode;
  }
  if (userId && Types.ObjectId.isValid(userId)) query.userId = new Types.ObjectId(userId);
  if (requestId) query.requestId = buildFlexibleSearchRegex(requestId);
  if (resolved === true) query.resolvedAt = { $ne: null };
  if (resolved === false) {
    const openFilter = { $or: [{ resolvedAt: { $exists: false } }, { resolvedAt: null }] };
    // The open queue is for actionable failures. Successful HTTP 2xx audit
    // records remain available when level=info is explicitly selected.
    if (!level) query.$and = [{ level: { $in: ['error', 'warning'] } }, openFilter];
    else query.$or = openFilter.$or;
  }
  if (from || to) {
    const createdAt: Record<string, Date> = {};
    if (from) {
      const fromDate = new Date(from);
      if (!Number.isNaN(fromDate.getTime())) createdAt.$gte = fromDate;
    }
    if (to) {
      const toDate = new Date(to);
      if (!Number.isNaN(toDate.getTime())) {
        // A date filter represents the whole local calendar day. Using midnight
        // as $lte silently discarded every log created later on the end date.
        toDate.setDate(toDate.getDate() + 1);
        createdAt.$lt = toDate;
      }
    }
    if (Object.keys(createdAt).length) query.createdAt = createdAt;
  }
  const regex = buildFlexibleSearchRegex(q);
  if (regex) {
    const searchOr = [
      { message: regex },
      { source: regex },
      { route: regex },
      { fingerprint: regex },
      { 'metadata.message': regex },
      { 'metadata.reason': regex },
    ];
    if (Array.isArray(query.$or)) {
      query.$and = [{ $or: query.$or }, { $or: searchOr }];
      delete query.$or;
    } else {
      query.$or = searchOr;
    }
  }

  return query;
}

function withCreatedAtGte(query: Record<string, unknown>, minDate: Date) {
  const createdAt = query.createdAt;
  const next: Record<string, unknown> =
    createdAt && typeof createdAt === 'object' && !Array.isArray(createdAt)
      ? { ...(createdAt as Record<string, unknown>) }
      : {};
  const currentGte = next.$gte instanceof Date ? next.$gte : null;
  if (!currentGte || currentGte.getTime() < minDate.getTime()) {
    next.$gte = minDate;
  }
  return { ...query, createdAt: next };
}

// A number of legacy records have an empty fingerprint rather than null.
// Treat both forms as missing so unrelated logs never collapse into one group.
const fingerprintGroupKey = {
  $cond: [
    { $gt: [{ $strLenCP: { $ifNull: ['$fingerprint', ''] } }, 0] },
    '$fingerprint',
    { $concat: [{ $ifNull: ['$source', ''] }, '|', { $ifNull: ['$message', ''] }] },
  ],
};

function csvCell(value: unknown): string {
  const text =
    value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(items: Array<Record<string, unknown>>): string {
  const headers = [
    'createdAt',
    'level',
    'category',
    'source',
    'message',
    'statusCode',
    'method',
    'route',
    'requestId',
    'sessionId',
    'ip',
    'userAgent',
    'fingerprint',
    'rawPayload',
    'resolvedAt',
  ];
  return [
    headers.join(','),
    ...items.map((item) => headers.map((header) => csvCell(item[header])).join(',')),
  ].join('\n');
}

function toText(items: Array<Record<string, unknown>>): string {
  return items
    .map((item) => {
      const time =
        item.createdAt instanceof Date
          ? item.createdAt.toISOString()
          : String(item.createdAt ?? '');
      return [
        `[${time}] ${String(item.level ?? '').toUpperCase()} ${item.source ?? ''}`,
        String(item.message ?? ''),
        item.requestId ? `requestId: ${item.requestId}` : '',
        item.metadata ? `metadata: ${JSON.stringify(item.metadata)}` : '',
        item.rawPayload ? `rawPayload: ${JSON.stringify(item.rawPayload)}` : '',
        '---',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
    await connectMongoose();
    await ensureErrorLogIndexes();

    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const limit = Math.max(10, Math.min(100, Number(url.searchParams.get('limit') ?? 25) || 25));
    const query = buildQuery(url);
    const skip = (page - 1) * limit;
    const exportFormat = url.searchParams.get('export');
    const grouped = url.searchParams.get('grouped') === 'true';

    if (exportFormat === 'json') {
      const rows = await ErrorLogModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(5000)
        .lean();
      return NextResponse.json(rows, {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'Content-Disposition': 'attachment; filename="error-logs.json"',
        },
      });
    }
    if (exportFormat === 'csv') {
      const rows = await ErrorLogModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(5000)
        .lean();
      const csv = toCsv(
        rows.map((item) => ({
          createdAt: item.createdAt.toISOString(),
          level: item.level,
          category: item.category,
          source: item.source,
          message: item.message,
          statusCode: item.statusCode,
          method: item.method,
          route: item.route,
          requestId: item.requestId,
          sessionId: item.sessionId,
          ip: item.ip,
          userAgent: item.userAgent,
          fingerprint: item.fingerprint,
          rawPayload: item.rawPayload,
          resolvedAt: item.resolvedAt ? item.resolvedAt.toISOString() : '',
        })),
      );
      return new NextResponse(csv, {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="error-logs.csv"',
        },
      });
    }
    if (exportFormat === 'text') {
      const rows = await ErrorLogModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(5000)
        .lean();
      return new NextResponse(toText(rows), {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': 'attachment; filename="error-logs.txt"',
        },
      });
    }

    // Last-7-days window (start of day, 6 days ago) for the trend chart.
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const recentQuery = withCreatedAtGte(query, sevenDaysAgo);

    const groupedRowsPromise = grouped
      ? ErrorLogModel.aggregate([
          { $match: query },
          { $sort: { createdAt: -1, _id: -1 } },
          {
            $group: {
              _id: fingerprintGroupKey,
              latest: { $first: '$$ROOT' },
              occurrenceCount: { $sum: { $ifNull: ['$occurrenceCount', 1] } },
              openCount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ['$level', ['error', 'warning']] },
                        { $eq: [{ $ifNull: ['$resolvedAt', null] }, null] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              lastSeenAt: { $max: '$createdAt' },
            },
          },
          { $sort: { lastSeenAt: -1, _id: 1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $replaceWith: {
              $mergeObjects: [
                '$latest',
                {
                  occurrenceCount: '$occurrenceCount',
                  openCount: '$openCount',
                  lastSeenAt: '$lastSeenAt',
                },
              ],
            },
          },
        ]).exec()
      : Promise.resolve(null);
    const groupedTotalPromise = grouped
      ? ErrorLogModel.aggregate([
          { $match: query },
          {
            $group: {
              _id: fingerprintGroupKey,
            },
          },
          { $count: 'count' },
        ]).exec()
      : Promise.resolve(null);

    const [
      regularItems,
      regularTotal,
      groupedRows,
      groupedTotal,
      stats,
      dailyRaw,
      topSourcesRaw,
      topFingerprintsRaw,
      categoryRaw,
    ] = await Promise.all([
      ErrorLogModel.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      ErrorLogModel.countDocuments(query).exec(),
      groupedRowsPromise,
      groupedTotalPromise,
      ErrorLogModel.aggregate<{
        open: number;
        resolved: number;
        error: number;
        warning: number;
        info: number;
        success: number;
        debug: number;
      }>([
        { $match: query },
        ...(grouped
          ? [
              { $sort: { createdAt: -1, _id: -1 } as const },
              {
                $group: {
                  _id: fingerprintGroupKey,
                  level: { $first: '$level' },
                  resolvedAt: { $first: '$resolvedAt' },
                },
              },
            ]
          : []),
        {
          $facet: {
            total: [{ $count: 'count' }],
            open: [
              {
                $match: {
                  level: { $in: ['error', 'warning'] },
                  $or: [{ resolvedAt: { $exists: false } }, { resolvedAt: null }],
                },
              },
              { $count: 'count' },
            ],
            resolved: [{ $match: { resolvedAt: { $ne: null } } }, { $count: 'count' }],
            error: [{ $match: { level: 'error' } }, { $count: 'count' }],
            warning: [{ $match: { level: 'warning' } }, { $count: 'count' }],
            info: [{ $match: { level: 'info' } }, { $count: 'count' }],
            success: [{ $match: { level: 'success' } }, { $count: 'count' }],
            debug: [{ $match: { level: 'debug' } }, { $count: 'count' }],
          },
        },
        {
          $project: {
            total: { $ifNull: [{ $arrayElemAt: ['$total.count', 0] }, 0] },
            open: { $ifNull: [{ $arrayElemAt: ['$open.count', 0] }, 0] },
            resolved: { $ifNull: [{ $arrayElemAt: ['$resolved.count', 0] }, 0] },
            error: { $ifNull: [{ $arrayElemAt: ['$error.count', 0] }, 0] },
            warning: { $ifNull: [{ $arrayElemAt: ['$warning.count', 0] }, 0] },
            info: { $ifNull: [{ $arrayElemAt: ['$info.count', 0] }, 0] },
            success: { $ifNull: [{ $arrayElemAt: ['$success.count', 0] }, 0] },
            debug: { $ifNull: [{ $arrayElemAt: ['$debug.count', 0] }, 0] },
          },
        },
      ]).exec(),
      ErrorLogModel.aggregate<{ _id: string; total: number; error: number }>([
        { $match: recentQuery },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Tehran' },
            },
            total: { $sum: 1 },
            error: { $sum: { $cond: [{ $eq: ['$level', 'error'] }, 1, 0] } },
          },
        },
      ]).exec(),
      ErrorLogModel.aggregate<{ _id: string; count: number; open: number; error: number }>([
        { $match: recentQuery },
        {
          $group: {
            _id: '$source',
            count: { $sum: 1 },
            open: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$level', ['error', 'warning']] },
                      { $eq: [{ $ifNull: ['$resolvedAt', null] }, null] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            error: { $sum: { $cond: [{ $eq: ['$level', 'error'] }, 1, 0] } },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]).exec(),
      ErrorLogModel.aggregate<{
        _id: string;
        count: number;
        open: number;
        source: string;
        message: string;
        lastSeenAt: Date;
      }>([
        { $match: recentQuery },
        {
          $group: {
            _id: fingerprintGroupKey,
            count: { $sum: 1 },
            open: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$level', ['error', 'warning']] },
                      { $eq: [{ $ifNull: ['$resolvedAt', null] }, null] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            source: { $last: '$source' },
            message: { $last: '$message' },
            lastSeenAt: { $max: '$createdAt' },
          },
        },
        { $sort: { count: -1, lastSeenAt: -1 } },
        { $limit: 8 },
      ]).exec(),
      ErrorLogModel.aggregate<{ _id: string; count: number }>([
        { $match: query },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]).exec(),
    ]);
    const items = grouped ? (groupedRows ?? []) : regularItems;
    const total = grouped ? Number(groupedTotal?.[0]?.count ?? 0) : regularTotal;

    // Fill every day in the 7-day window, even days with zero logs.
    const dailyMap = new Map(dailyRaw.map((d) => [d._id, d]));
    const daily: Array<{ date: string; total: number; error: number }> = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(sevenDaysAgo);
      d.setDate(d.getDate() + i);
      const key = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Tehran',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d); // YYYY-MM-DD
      const row = dailyMap.get(key);
      daily.push({ date: key, total: row?.total ?? 0, error: row?.error ?? 0 });
    }

    return NextResponse.json(
      {
        data: items.map((item) => ({
          id: String(item._id),
          level: item.level,
          category: item.category,
          source: item.source,
          message: item.message,
          stack: item.stack,
          statusCode: item.statusCode,
          route: item.route,
          method: item.method,
          requestId: item.requestId ?? null,
          sessionId: item.sessionId ?? null,
          ip: item.ip ?? null,
          userAgent: item.userAgent ?? null,
          userId: item.userId ? String(item.userId) : null,
          fingerprint: item.fingerprint,
          metadata: item.metadata,
          rawPayload: item.rawPayload,
          occurrenceCount: Number(item.occurrenceCount ?? 1),
          resolvedAt: item.resolvedAt ? item.resolvedAt.toISOString() : null,
          resolvedNote: item.resolvedNote,
          createdAt: item.createdAt.toISOString(),
          updatedAt: item.updatedAt.toISOString(),
          ...(grouped
            ? {
                occurrenceCount: Number(item.occurrenceCount ?? 1),
                openCount: Number(item.openCount ?? 0),
                lastSeenAt:
                  item.lastSeenAt instanceof Date
                    ? item.lastSeenAt.toISOString()
                    : new Date(item.lastSeenAt ?? item.createdAt).toISOString(),
              }
            : {}),
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        stats: stats[0] ?? {
          total: 0,
          open: 0,
          resolved: 0,
          error: 0,
          warning: 0,
          info: 0,
          success: 0,
          debug: 0,
        },
        daily,
        topSources: topSourcesRaw.map((item) => ({
          source: item._id || 'unknown',
          count: item.count,
          open: item.open,
          error: item.error,
        })),
        topFingerprints: topFingerprintsRaw
          .filter((item) => item._id)
          .map((item) => ({
            fingerprint: item._id,
            count: item.count,
            open: item.open,
            source: item.source,
            message: item.message,
            lastSeenAt:
              item.lastSeenAt instanceof Date
                ? item.lastSeenAt.toISOString()
                : new Date(item.lastSeenAt).toISOString(),
          })),
        categories: categoryRaw.map((item) => ({
          category: item._id || 'system',
          count: item.count,
        })),
        grouped,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('Failed to list error logs', error);
    return jsonError(500, 'Failed to list error logs');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'orders:write');
    await connectMongoose();

    const payload = await req.json().catch(() => null);
    const ids: string[] = Array.isArray(payload?.ids)
      ? payload.ids.map(String).filter((id: string) => Types.ObjectId.isValid(id))
      : [];
    const fingerprints: string[] = Array.isArray(payload?.fingerprints)
      ? payload.fingerprints.map(String).filter(Boolean).slice(0, 100)
      : [];
    if (!ids.length && !fingerprints.length)
      return jsonError(400, 'ids or fingerprints is required');

    const resolved = payload?.resolved !== false;
    const note = typeof payload?.note === 'string' ? payload.note.trim() : undefined;

    await ErrorLogModel.updateMany(
      {
        $or: [
          ...(ids.length
            ? [{ _id: { $in: ids.map((id: string) => new Types.ObjectId(id)) } }]
            : []),
          ...(fingerprints.length ? [{ fingerprint: { $in: fingerprints } }] : []),
        ],
      },
      resolved
        ? {
            $set: {
              resolvedAt: new Date(),
              resolvedBy: user._id,
              ...(note ? { resolvedNote: note } : {}),
            },
          }
        : { $unset: { resolvedAt: 1, resolvedBy: 1, resolvedNote: 1 } },
    ).exec();
    logAuditLater({
      action: 'update',
      entity: 'errorLog',
      summary: resolved ? `حل‌کردن ${ids.length} لاگ خطا` : `بازکردن ${ids.length} لاگ خطا`,
      actor: actorFromUser(user),
      changes: [{ field: 'resolved', after: resolved }],
      severity: 'medium',
      metadata: { ids, note },
      ...requestContext(req),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, 'Failed to update error logs');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'orders:write');
    await connectMongoose();
    const payload = await req.json().catch(() => null);
    if (payload?.action !== 'retry' || !Types.ObjectId.isValid(String(payload?.id ?? ''))) {
      return jsonError(400, 'برای retry باید action=retry و شناسه لاگ معتبر ارسال شود');
    }
    const item = await ErrorLogModel.findById(String(payload.id)).lean();
    if (!item) return jsonError(404, 'لاگ پیدا نشد');
    const metadata =
      item.metadata && typeof item.metadata === 'object'
        ? (item.metadata as Record<string, unknown>)
        : {};
    const jobId = String(
      metadata.jobId ?? metadata.standaloneJobId ?? metadata.syncJobId ?? '',
    ).trim();
    if (!jobId)
      return jsonError(
        409,
        'این لاگ شناسه job قابل retry ندارد؛ ابتدا از پنل همان عملیات تطبیق دهید',
      );
    const result = await retryStandaloneSyncJob(jobId);
    logAuditLater({
      action: 'update',
      entity: 'errorLog',
      summary: `retry لاگ ${String(payload.id)}`,
      actor: actorFromUser(user),
      changes: [{ field: 'retryJobId', after: jobId }],
      severity: 'medium',
      metadata: { logId: String(payload.id), jobId },
      ...requestContext(req),
    });
    return NextResponse.json({ ok: true, jobId, result });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(502, error instanceof Error ? error.message : 'retry عملیات ناموفق بود');
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'orders:write');
    await connectMongoose();

    const url = new URL(req.url);
    const resolvedOnly = parseBoolean(url.searchParams.get('resolvedOnly')) !== false;
    const olderThanDays = Math.max(
      1,
      Math.min(365, Number(url.searchParams.get('olderThanDays') ?? 30) || 30),
    );
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);

    const query = resolvedOnly
      ? { resolvedAt: { $ne: null }, createdAt: { $lt: cutoff } }
      : { createdAt: { $lt: cutoff } };
    const result = await ErrorLogModel.deleteMany(query).exec();
    logAuditLater({
      action: 'delete',
      entity: 'errorLog',
      summary: `حذف ${result.deletedCount ?? 0} لاگ خطا`,
      actor: actorFromUser(user),
      severity: 'high',
      metadata: { resolvedOnly, olderThanDays, deleted: result.deletedCount ?? 0 },
      ...requestContext(req),
    });

    return NextResponse.json({ ok: true, deleted: result.deletedCount ?? 0 });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, 'Failed to delete error logs');
  }
}
