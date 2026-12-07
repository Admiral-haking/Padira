import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { getLinkageDriftReport } from '@/services/sync/linkage-drift';

export const runtime = 'nodejs';

function toLimit(value: string | null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.floor(parsed), 200) : 50;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();
    const report = await getLinkageDriftReport(toLimit(req.nextUrl.searchParams.get('limit')));
    return NextResponse.json(report);
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.marketplace-linkage.drift',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'دریافت گزارش ناسازگاری اتصال‌ها ناموفق بود.');
  }
}
