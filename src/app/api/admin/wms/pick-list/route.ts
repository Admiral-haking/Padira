import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { buildPickList } from '@/services/wms/analyticsService';
import { positiveWmsQuantitySchema } from '@/services/wms/quantity-schema';

export const runtime = 'nodejs';

const schema = z.object({
  warehouseCode: z.string().trim().optional(),
  lines: z
    .array(
      z.object({
        barcode: z.string().trim().optional(),
        variantId: z.string().trim().optional(),
        quantity: positiveWmsQuantitySchema,
      }),
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const body = schema.parse(await req.json());
    return NextResponse.json(await buildPickList(body.lines, body.warehouseCode ?? 'MAIN'));
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی لیست برداشت معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در ساخت لیست برداشت.');
  }
}
