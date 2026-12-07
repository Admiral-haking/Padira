import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { getSuggestions } from '@/services/wms/analyticsService';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const params = req.nextUrl.searchParams;
    const warehouseCode = params.get('warehouseCode') ?? 'MAIN';
    const windowDays = Number(params.get('windowDays')) || 30;
    return NextResponse.json(await getSuggestions(warehouseCode, windowDays));
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت پیشنهادها.');
  }
}
