import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import {
  AuditLogModel,
  ensureAuditLogIndexes,
} from '@/business/model-access/observability/AuditLog';
import UserModel from '@/business/model-access/User';
import ProductModel from '@/business/model-access/catalog/Product';
import { buildFlexibleSearchRegex } from '@/utils/text';

export const runtime = 'nodejs';

const ACTIONS = new Set(['create', 'update', 'delete', 'login', 'logout', 'publish', 'other']);
const SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
const DAY_MS = 24 * 60 * 60 * 1000;

type LeanAuditItem = Record<string, any>;

function buildQuery(url: URL) {
  const query: Record<string, unknown> = {};
  const action = url.searchParams.get('action');
  const entity = url.searchParams.get('entity');
  const entityId = url.searchParams.get('entityId');
  const actorId = url.searchParams.get('actorId');
  const actorRole = url.searchParams.get('actorRole')?.trim();
  const actorPhone = url.searchParams.get('actorPhone')?.trim();
  const ip = url.searchParams.get('ip')?.trim();
  const requestId = url.searchParams.get('requestId')?.trim();
  const route = url.searchParams.get('route')?.trim();
  const method = url.searchParams.get('method')?.trim().toUpperCase();
  const severity = url.searchParams.get('severity');
  const suspicious = url.searchParams.get('suspicious');
  const q = url.searchParams.get('q')?.trim();
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');

  if (action && ACTIONS.has(action)) query.action = action;
  if (entity) query.entity = entity;
  if (entityId) query.entityId = entityId;
  if (actorId && Types.ObjectId.isValid(actorId)) query.actorId = new Types.ObjectId(actorId);
  if (actorRole) query.actorRoles = actorRole;
  const actorPhoneRegex = buildFlexibleSearchRegex(actorPhone);
  const ipRegex = buildFlexibleSearchRegex(ip);
  const routeRegex = buildFlexibleSearchRegex(route);
  if (actorPhoneRegex) query.actorPhone = actorPhoneRegex;
  if (ipRegex) query.ip = ipRegex;
  if (requestId) query.requestId = buildFlexibleSearchRegex(requestId);
  if (routeRegex) query.route = routeRegex;
  if (method) query.method = method;
  if (severity && SEVERITIES.has(severity)) query.severity = severity;
  if (suspicious === '1' || suspicious === 'true') query.suspicious = true;
  if (suspicious === '0' || suspicious === 'false') query.suspicious = false;
  if (from || to) {
    const createdAt: Record<string, Date> = {};
    if (from) {
      const fromDate = new Date(from);
      if (!Number.isNaN(fromDate.getTime())) createdAt.$gte = fromDate;
    }
    if (to) {
      const toDate = new Date(to);
      if (!Number.isNaN(toDate.getTime())) {
        // Include the complete end calendar day instead of stopping at midnight.
        toDate.setDate(toDate.getDate() + 1);
        createdAt.$lt = toDate;
      }
    }
    if (Object.keys(createdAt).length) query.createdAt = createdAt;
  }
  const regex = buildFlexibleSearchRegex(q);
  if (regex) {
    query.$or = [
      { summary: regex },
      { entityLabel: regex },
      { entity: regex },
      { actorName: regex },
      { actorPhone: regex },
      { entityId: regex },
      { route: regex },
      { ip: regex },
    ];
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

function csvCell(value: unknown): string {
  const text =
    value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(items: Array<Record<string, unknown>>): string {
  const headers = [
    'createdAt',
    'actorName',
    'actorPhone',
    'action',
    'entity',
    'entityId',
    'entityLabel',
    'summary',
    'severity',
    'suspicious',
    'ip',
    'route',
    'changes',
    'requestId',
    'sessionId',
    'userAgent',
    'rawPayload',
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
        `[${time}] ${String(item.severity ?? '').toUpperCase()} ${item.action ?? ''} ${item.entity ?? ''}`,
        String(item.summary ?? item.entityLabel ?? ''),
        item.actorName || item.actorPhone
          ? `actor: ${item.actorName ?? ''} ${item.actorPhone ?? ''}`.trim()
          : '',
        item.requestId ? `requestId: ${item.requestId}` : '',
        item.changes ? `changes: ${JSON.stringify(item.changes)}` : '',
        item.rawPayload ? `rawPayload: ${JSON.stringify(item.rawPayload)}` : '',
        '---',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');
}

async function enrichAuditItems(items: LeanAuditItem[]) {
  const actorIds = items
    .map((item) => (item.actorId ? String(item.actorId) : ''))
    .filter((id) => Types.ObjectId.isValid(id));
  const actorPhones = items
    .map((item) => (typeof item.actorPhone === 'string' ? item.actorPhone.trim() : ''))
    .filter(Boolean);
  const variantIds = items
    .filter(
      (item) => item.entity === 'variant' && item.entityId && Types.ObjectId.isValid(item.entityId),
    )
    .map((item) => String(item.entityId));

  const [users, variantProducts] = await Promise.all([
    actorIds.length || actorPhones.length
      ? UserModel.find({
          $or: [
            ...(actorIds.length
              ? [{ _id: { $in: actorIds.map((id) => new Types.ObjectId(id)) } }]
              : []),
            ...(actorPhones.length ? [{ phone: { $in: actorPhones } }] : []),
          ],
        })
          .select({ fname: 1, lname: 1, phone: 1, roles: 1, avatar: 1 })
          .lean()
      : Promise.resolve([]),
    variantIds.length
      ? ProductModel.find({
          'variants._id': { $in: variantIds.map((id) => new Types.ObjectId(id)) },
        })
          .select({ title: 1, slug: 1, variants: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  const userById = new Map<string, any>();
  const userByPhone = new Map<string, any>();
  for (const user of users as any[]) {
    userById.set(String(user._id), user);
    if (user.phone) userByPhone.set(String(user.phone), user);
  }

  const variantById = new Map<string, any>();
  for (const product of variantProducts as any[]) {
    for (const variant of product.variants ?? []) {
      const id = String(variant?._id ?? '');
      if (!variantIds.includes(id)) continue;
      const mediaId =
        Array.isArray(variant.mediaIds) && variant.mediaIds[0]
          ? String(variant.mediaIds[0])
          : undefined;
      variantById.set(id, {
        productId: String(product._id),
        productTitle: product.title,
        productSlug: product.slug,
        variantSku: variant.sku,
        variantBarcode: variant.barcode,
        mediaId,
        imageUrl: mediaId ? `/api/media/${mediaId}.png?type=thumb` : undefined,
      });
    }
  }

  return items.map<LeanAuditItem>((item) => {
    const user =
      (item.actorId ? userById.get(String(item.actorId)) : null) ||
      (item.actorPhone ? userByPhone.get(String(item.actorPhone)) : null);
    const name = user ? [user.fname, user.lname].filter(Boolean).join(' ').trim() : '';
    const avatarId = user?.avatar?.thumbId ?? user?.avatar?.mobileId ?? user?.avatar?.originalId;
    const enrichedMetadata = {
      ...(item.metadata && typeof item.metadata === 'object' ? item.metadata : {}),
      ...(user && avatarId
        ? { actorAvatarUrl: `/api/media/${String(avatarId)}.png?type=thumb` }
        : {}),
      ...(item.entity === 'variant' && item.entityId
        ? (variantById.get(String(item.entityId)) ?? {})
        : {}),
      ...(item.entity === 'media' && item.entityId
        ? {
            mediaId: item.entityId,
            imageUrl: `/api/media/${item.entityId}.png?type=thumb`,
          }
        : {}),
    };
    return {
      ...item,
      actorName: item.actorName || name || undefined,
      actorPhone: item.actorPhone || user?.phone,
      actorRoles: item.actorRoles?.length ? item.actorRoles : user?.roles,
      metadata: enrichedMetadata,
    };
  });
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'users:read');
    await connectMongoose();
    await ensureAuditLogIndexes();

    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const limit = Math.max(10, Math.min(100, Number(url.searchParams.get('limit') ?? 25) || 25));
    const query = buildQuery(url);
    const skip = (page - 1) * limit;
    const exportFormat = url.searchParams.get('export');

    if (exportFormat === 'json') {
      const rows = await AuditLogModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(5000)
        .lean();
      return NextResponse.json(rows, {
        headers: { 'Content-Disposition': 'attachment; filename="audit-logs.json"' },
      });
    }
    if (exportFormat === 'csv') {
      const rows = await AuditLogModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(5000)
        .lean();
      const csv = toCsv(
        rows.map((item) => ({
          createdAt: item.createdAt.toISOString(),
          actorName: item.actorName,
          actorPhone: item.actorPhone,
          action: item.action,
          entity: item.entity,
          entityId: item.entityId,
          entityLabel: item.entityLabel,
          summary: item.summary,
          severity: item.severity,
          suspicious: item.suspicious,
          ip: item.ip,
          route: item.route,
          requestId: item.requestId,
          sessionId: item.sessionId,
          userAgent: item.userAgent,
          changes: item.changes,
          rawPayload: item.rawPayload,
        })),
      );
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="audit-logs.csv"',
        },
      });
    }
    if (exportFormat === 'text') {
      const rows = await AuditLogModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(5000)
        .lean();
      return new NextResponse(toText(rows), {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': 'attachment; filename="audit-logs.txt"',
        },
      });
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const recentQuery = withCreatedAtGte(query, sevenDaysAgo);

    const [items, total, stats, topActorsRaw, dailyRaw, alertsRaw, topEntitiesRaw, topRoutesRaw] =
      await Promise.all([
        AuditLogModel.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
        AuditLogModel.countDocuments(query).exec(),
        AuditLogModel.aggregate<{
          total: number;
          create: number;
          update: number;
          delete: number;
          login: number;
          logout: number;
          publish: number;
          other: number;
          high: number;
          suspicious: number;
          critical: number;
        }>([
          { $match: query },
          {
            $facet: {
              total: [{ $count: 'count' }],
              create: [{ $match: { action: 'create' } }, { $count: 'count' }],
              update: [{ $match: { action: 'update' } }, { $count: 'count' }],
              delete: [{ $match: { action: 'delete' } }, { $count: 'count' }],
              login: [{ $match: { action: 'login' } }, { $count: 'count' }],
              logout: [{ $match: { action: 'logout' } }, { $count: 'count' }],
              publish: [{ $match: { action: 'publish' } }, { $count: 'count' }],
              other: [{ $match: { action: 'other' } }, { $count: 'count' }],
              high: [{ $match: { severity: 'high' } }, { $count: 'count' }],
              suspicious: [{ $match: { suspicious: true } }, { $count: 'count' }],
              critical: [{ $match: { severity: 'critical' } }, { $count: 'count' }],
            },
          },
          {
            $project: {
              total: { $ifNull: [{ $arrayElemAt: ['$total.count', 0] }, 0] },
              create: { $ifNull: [{ $arrayElemAt: ['$create.count', 0] }, 0] },
              update: { $ifNull: [{ $arrayElemAt: ['$update.count', 0] }, 0] },
              delete: { $ifNull: [{ $arrayElemAt: ['$delete.count', 0] }, 0] },
              login: { $ifNull: [{ $arrayElemAt: ['$login.count', 0] }, 0] },
              logout: { $ifNull: [{ $arrayElemAt: ['$logout.count', 0] }, 0] },
              publish: { $ifNull: [{ $arrayElemAt: ['$publish.count', 0] }, 0] },
              other: { $ifNull: [{ $arrayElemAt: ['$other.count', 0] }, 0] },
              high: { $ifNull: [{ $arrayElemAt: ['$high.count', 0] }, 0] },
              suspicious: { $ifNull: [{ $arrayElemAt: ['$suspicious.count', 0] }, 0] },
              critical: { $ifNull: [{ $arrayElemAt: ['$critical.count', 0] }, 0] },
            },
          },
        ]).exec(),
        AuditLogModel.aggregate<{
          _id: unknown;
          name: string;
          phone: string;
          roles: string[];
          count: number;
          highRisk: number;
        }>([
          { $match: recentQuery },
          {
            $group: {
              _id: { id: '$actorId', phone: '$actorPhone' },
              name: { $last: '$actorName' },
              phone: { $last: '$actorPhone' },
              roles: { $last: '$actorRoles' },
              count: { $sum: 1 },
              highRisk: {
                $sum: {
                  $cond: [
                    { $or: ['$suspicious', { $in: ['$severity', ['high', 'critical']] }] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 8 },
        ]).exec(),
        AuditLogModel.aggregate<{ _id: string; total: number }>([
          { $match: recentQuery },
          {
            $group: {
              _id: {
                $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Tehran' },
              },
              total: { $sum: 1 },
            },
          },
        ]).exec(),
        AuditLogModel.find({ ...query, suspicious: true })
          .sort({ createdAt: -1 })
          .limit(5)
          .select({ action: 1, entity: 1, entityLabel: 1, summary: 1, actorName: 1, createdAt: 1 })
          .lean(),
        AuditLogModel.aggregate<{ _id: string; count: number; suspicious: number }>([
          { $match: query },
          {
            $group: {
              _id: '$entity',
              count: { $sum: 1 },
              suspicious: { $sum: { $cond: ['$suspicious', 1, 0] } },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 30 },
        ]).exec(),
        AuditLogModel.aggregate<{ _id: string; count: number }>([
          { $match: recentQuery },
          { $match: { route: { $nin: [null, ''] } } },
          { $group: { _id: '$route', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 },
        ]).exec(),
      ]);

    const enrichedItems = await enrichAuditItems(items as LeanAuditItem[]);
    const dailyMap = new Map(dailyRaw.map((d) => [d._id, d]));
    const daily: Array<{ date: string; total: number }> = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(sevenDaysAgo.getTime() + i * DAY_MS);
      const key = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Tehran',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);
      daily.push({ date: key, total: dailyMap.get(key)?.total ?? 0 });
    }

    return NextResponse.json({
      data: enrichedItems.map((item) => ({
        id: String(item._id),
        action: item.action,
        entity: item.entity,
        entityId: item.entityId,
        entityLabel: item.entityLabel,
        summary: item.summary,
        actorId: item.actorId ? String(item.actorId) : null,
        actorName: item.actorName,
        actorPhone: item.actorPhone,
        actorRoles: item.actorRoles ?? [],
        changes: item.changes ?? [],
        route: item.route,
        method: item.method,
        ip: item.ip,
        userAgent: item.userAgent,
        metadata: item.metadata,
        rawPayload: item.rawPayload,
        severity: item.severity ?? 'medium',
        suspicious: item.suspicious ?? false,
        createdAt: item.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      stats: stats[0] ?? {
        total: 0,
        create: 0,
        update: 0,
        delete: 0,
        login: 0,
        logout: 0,
        publish: 0,
        other: 0,
        high: 0,
        suspicious: 0,
        critical: 0,
      },
      topActors: topActorsRaw.map((a) => ({
        id:
          a._id && typeof a._id === 'object' && 'id' in a._id && (a._id as any).id
            ? String((a._id as any).id)
            : null,
        name: a.name || 'نامشخص',
        phone: a.phone || null,
        roles: a.roles ?? [],
        count: a.count,
        highRisk: a.highRisk,
      })),
      daily,
      alerts: alertsRaw.map((item) => ({
        id: String(item._id),
        action: item.action,
        entity: item.entity,
        entityLabel: item.entityLabel,
        summary: item.summary,
        actorName: item.actorName,
        createdAt: item.createdAt.toISOString(),
      })),
      entities: topEntitiesRaw.map((item) => ({
        entity: item._id,
        count: item.count,
        suspicious: item.suspicious,
      })),
      topRoutes: topRoutesRaw.map((item) => ({
        route: item._id,
        count: item.count,
      })),
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('Failed to list audit logs', error);
    return jsonError(500, 'Failed to list audit logs');
  }
}
