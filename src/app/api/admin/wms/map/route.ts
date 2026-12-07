import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError, jsonWithETag } from '@/lib/http';
import { getWarehouseMap } from '@/services/wms/warehouseMapService';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const warehouseCode = req.nextUrl.searchParams.get('warehouseCode') ?? 'MAIN';
    const map = await getWarehouseMap(warehouseCode);
    // Hash everything except the per-request generatedAt timestamp so an unchanged
    // layout returns a stable ETag (304 on revalidation).
    const { generatedAt: _ignored, ...stable } = map;
    return jsonWithETag(map, req.headers.get('if-none-match'), { etagSource: stable });
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonError(error.status, error.message);
    }
    const message = error instanceof Error ? error.message : 'خطا در دریافت نقشه انبار.';
    return jsonError(500, message);
  }
}
