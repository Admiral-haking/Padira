import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import {
  CustomerVisitEventModel,
  ensureCustomerVisitEventIndexes,
} from '@/business/model-access/observability/CustomerVisitEvent';
import UserModel from '@/business/model-access/User';

export const runtime = 'nodejs';

function daysAgo(days: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - Math.max(0, days - 1));
  return date;
}

function avgDurationLabel(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}m ${rest}s`;
}

function toNonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
    await connectMongoose();
    await ensureCustomerVisitEventIndexes();

    const url = new URL(req.url);
    const days = Math.max(1, Math.min(90, Number(url.searchParams.get('days') ?? 7) || 7));
    const from = daysAgo(days);
    // Historical admin events are excluded as well as preventing new ones in
    // the tracker, so the dashboard becomes useful immediately after deploy.
    const match = {
      createdAt: { $gte: from },
      path: { $not: /^\/admin(?:\/|$|\?)/ },
    };

    const [
      pageviews,
      sessions,
      visitors,
      knownUsers,
      avgDurationRaw,
      topSources,
      topPages,
      recentSessions,
      daily,
    ] = await Promise.all([
      CustomerVisitEventModel.countDocuments({ ...match, eventType: 'pageview' }),
      CustomerVisitEventModel.distinct('sessionId', match).then((items) => items.length),
      CustomerVisitEventModel.distinct('visitorId', match).then((items) => items.length),
      CustomerVisitEventModel.distinct('userId', {
        ...match,
        userId: { $exists: true, $ne: null },
      }).then((items) => items.length),
      CustomerVisitEventModel.aggregate<{ avgDurationMs: number }>([
        { $match: { ...match, eventType: 'heartbeat', durationMs: { $gt: 0 } } },
        { $group: { _id: null, avgDurationMs: { $avg: '$durationMs' } } },
      ]),
      CustomerVisitEventModel.aggregate<{ _id: string; count: number; sessions: string[] }>([
        { $match: { ...match, eventType: 'pageview' } },
        {
          $group: {
            _id: { $ifNull: ['$source', 'unknown'] },
            count: { $sum: 1 },
            sessions: { $addToSet: '$sessionId' },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      CustomerVisitEventModel.aggregate<{ _id: string; count: number; avgDurationMs: number }>([
        { $match: match },
        {
          $group: {
            _id: '$path',
            count: { $sum: { $cond: [{ $eq: ['$eventType', 'pageview'] }, 1, 0] } },
            avgDurationMs: { $avg: '$durationMs' },
          },
        },
        { $match: { count: { $gt: 0 } } },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      CustomerVisitEventModel.aggregate<{
        _id: string;
        visitorId: string;
        startedAt: Date;
        lastSeenAt: Date;
        source: string;
        referrer?: string;
        landingPath?: string;
        pages: string[];
        pageviews: number;
        durationMs: number;
        device: string;
        userId?: string;
      }>([
        { $match: match },
        { $sort: { createdAt: 1 } },
        {
          $group: {
            _id: '$sessionId',
            visitorId: { $first: '$visitorId' },
            startedAt: { $first: '$createdAt' },
            lastSeenAt: { $last: '$createdAt' },
            source: { $first: '$source' },
            referrer: { $first: '$referrer' },
            landingPath: { $first: '$landingPath' },
            pages: { $addToSet: '$path' },
            pageviews: { $sum: { $cond: [{ $eq: ['$eventType', 'pageview'] }, 1, 0] } },
            durationMs: { $max: '$durationMs' },
            device: { $first: '$device' },
            userId: { $first: '$userId' },
          },
        },
        { $sort: { lastSeenAt: -1 } },
        { $limit: 30 },
      ]),
      CustomerVisitEventModel.aggregate<{ _id: string; pageviews: number; sessions: string[] }>([
        { $match: { ...match, eventType: 'pageview' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            pageviews: { $sum: 1 },
            sessions: { $addToSet: '$sessionId' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const userIds = Array.from(
      new Set(
        recentSessions
          .map((item) => (item.userId ? String(item.userId) : ''))
          .filter((value) => value.length > 0),
      ),
    );
    const users = userIds.length
      ? await UserModel.find({ _id: { $in: userIds } })
          .select({ phone: 1, fname: 1, lname: 1, nationalId: 1, nationalid: 1 })
          .lean<Array<Record<string, unknown>>>()
      : [];
    const userMap = new Map(
      users.map((user) => {
        const id = String(user._id ?? '');
        const fname = toNonEmptyString(user.fname);
        const lname = toNonEmptyString(user.lname);
        return [
          id,
          {
            id,
            name: [fname, lname].filter(Boolean).join(' '),
            phone: toNonEmptyString(user.phone),
            nationalId: toNonEmptyString(user.nationalId) || toNonEmptyString(user.nationalid),
          },
        ] as const;
      }),
    );

    const avgDurationMs = avgDurationRaw[0]?.avgDurationMs ?? 0;
    return NextResponse.json({
      data: {
        rangeDays: days,
        stats: {
          pageviews,
          sessions,
          visitors,
          knownUsers,
          avgDurationMs,
          avgDurationLabel: avgDurationLabel(avgDurationMs),
        },
        topSources: topSources.map((item) => ({
          source: item._id || 'unknown',
          pageviews: item.count,
          sessions: item.sessions.length,
        })),
        topPages: topPages.map((item) => ({
          path: item._id,
          pageviews: item.count,
          avgDurationLabel: avgDurationLabel(item.avgDurationMs ?? 0),
        })),
        recentSessions: recentSessions.map((item) => {
          const userId = item.userId ? String(item.userId) : '';
          return {
            sessionId: item._id,
            visitorId: item.visitorId,
            startedAt: item.startedAt,
            lastSeenAt: item.lastSeenAt,
            source: item.source || 'unknown',
            referrer: item.referrer || '',
            landingPath: item.landingPath || '',
            pages: item.pages.slice(0, 8),
            pageviews: item.pageviews,
            durationLabel: avgDurationLabel(item.durationMs ?? 0),
            device: item.device || 'unknown',
            userId,
            user: userId
              ? (userMap.get(userId) ?? { id: userId, name: '', phone: '', nationalId: '' })
              : null,
          };
        }),
        daily: daily.map((item) => ({
          date: item._id,
          pageviews: item.pageviews,
          sessions: item.sessions.length,
        })),
      },
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('Failed to load customer monitoring', error);
    return jsonError(500, 'Internal Server Error');
  }
}
