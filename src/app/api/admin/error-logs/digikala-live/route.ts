import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import {
  ensureErrorLogIndexes,
  ErrorLogModel,
} from '@/business/model-access/observability/ErrorLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Small, bounded feed for the Digikala panel header.
 *
 * Do not route this widget through the full error-log report: that endpoint
 * intentionally computes counts, charts and groupings and is far too expensive
 * to poll from every open admin tab.
 */
export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
    await connectMongoose();
    await ensureErrorLogIndexes();

    const items = await ErrorLogModel.find({
      level: 'error',
      source: /^digikala(?:\.|$)/,
      resolvedAt: null,
    })
      .select({ source: 1, message: 1, statusCode: 1, createdAt: 1 })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .maxTimeMS(2_000)
      .lean();

    return NextResponse.json(
      {
        data: items.map((item) => ({
          id: String(item._id),
          level: item.level,
          source: item.source,
          message: item.message,
          statusCode: item.statusCode,
          createdAt: item.createdAt.toISOString(),
        })),
      },
      { headers: { 'Cache-Control': 'private, max-age=30, stale-while-revalidate=60' } },
    );
  } catch (error) {
    const status = Number((error as { status?: unknown })?.status);
    return NextResponse.json(
      {
        error:
          status === 401 || status === 403
            ? 'دسترسی مجاز نیست'
            : 'خطا در دریافت رخدادهای دیجی‌کالا',
      },
      { status: Number.isInteger(status) && status >= 400 && status < 600 ? status : 503 },
    );
  }
}
