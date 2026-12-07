import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { getAlerts } from '@/services/wms/analyticsService';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const warehouseCode = req.nextUrl.searchParams.get('warehouseCode') ?? undefined;
    return NextResponse.json(await getAlerts(warehouseCode));
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت هشدارها.');
  }
}
