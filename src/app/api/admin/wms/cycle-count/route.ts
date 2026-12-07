import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { applyCycleCount } from '@/services/wms/cycleCountService';
import { nonnegativeWmsQuantitySchema } from '@/services/wms/quantity-schema';

export const runtime = 'nodejs';

const schema = z.object({
  warehouseCode: z.string().trim().optional(),
  entries: z
    .array(
      z.object({
        barcode: z.string().trim().optional(),
        variantId: z.string().trim().optional(),
        binCode: z.string().trim().min(1),
        countedQuantity: nonnegativeWmsQuantitySchema,
        lotNo: z.string().trim().optional(),
        serialNo: z.string().trim().optional(),
        ownerCode: z.string().trim().optional(),
      }),
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'wms:write');
    const body = schema.parse(await req.json());
    const result = await applyCycleCount(body.entries, {
      warehouseCode: body.warehouseCode,
      actorId: user._id.toString(),
    });
    logAuditLater({
      action: 'update',
      entity: 'wms-cycle-count',
      summary: `شمارش دوره‌ای: ${result.adjusted} مغایرت اصلاح شد`,
      actor: actorFromUser(user),
      metadata: { counted: result.counted, adjusted: result.adjusted },
      severity: 'high',
      ...requestContext(req),
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی شمارش معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در ثبت شمارش دوره‌ای.');
  }
}
