import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { getVariantSyncPayloads } from '@/services/sync/variant-sync-payload';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ variantId: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  const { variantId } = await context.params;
  if (!Types.ObjectId.isValid(variantId)) return jsonError(400, 'شناسه تنوع معتبر نیست.');

  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();
    const rows = await getVariantSyncPayloads(variantId);
    return NextResponse.json({ variantId, rows });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.inventory-sync-payloads.get',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: { variantId },
    });
    return jsonError(500, 'دریافت آخرین ارسال‌های همگام‌سازی ناموفق بود.');
  }
}
