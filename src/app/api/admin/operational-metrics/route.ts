import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { getOperationalMetrics } from '@/services/observability/operational-metrics';

export const runtime = 'nodejs';

function toWindow(value: string | null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.floor(parsed), 24 * 30) : 24;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();
    const metrics = await getOperationalMetrics(toWindow(req.nextUrl.searchParams.get('hours')));
    return NextResponse.json(metrics);
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.operational-metrics',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'دریافت متریک‌های عملیاتی ناموفق بود.');
  }
}
