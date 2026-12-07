import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { expiringBalances } from '@/services/wms/reconcileService';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const params = req.nextUrl.searchParams;
    const days = Number(params.get('days')) || 30;
    const warehouseCode = params.get('warehouseCode') ?? undefined;
    return NextResponse.json({ data: await expiringBalances(days, warehouseCode), days });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(
      500,
      error instanceof Error ? error.message : 'خطا در دریافت کالاهای نزدیک انقضا.',
    );
  }
}
