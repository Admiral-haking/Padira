import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { getLiveInventory } from '@/services/wms/wmsService';

export const runtime = 'nodejs';

function toLimit(value: string | null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 40;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const params = req.nextUrl.searchParams;
    const pageParam = Number(params.get('page'));
    const inventory = await getLiveInventory({
      q: params.get('q') ?? undefined,
      limit: toLimit(params.get('limit')),
      page: Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1,
      lowStockOnly: params.get('lowStockOnly') === 'true',
    });

    return NextResponse.json(inventory);
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonError(error.status, error.message);
    }
    const message = error instanceof Error ? error.message : 'خطا در دریافت موجودی لحظه‌ای.';
    return jsonError(500, message);
  }
}
