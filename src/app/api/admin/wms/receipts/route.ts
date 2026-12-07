import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { receiveStock } from '@/services/wms/wmsService';
import { wmsReceiveStockSchema } from '@/services/wms/request-schemas';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'wms:write');
    const payload = wmsReceiveStockSchema.parse(await req.json());
    const result = await receiveStock({
      ...payload,
      actorId: user._id.toString(),
      source: payload.source ?? 'admin-panel',
    });

    logAuditLater({
      action: 'update',
      entity: 'wms-movement',
      entityId: result.movementId,
      entityLabel: result.title,
      summary:
        `ثبت ورود ${result.quantityDelta} عدد ${result.title ?? result.barcode ?? ''}`.trim(),
      actor: actorFromUser(user),
      metadata: {
        barcode: payload.barcode,
        binCode: payload.binCode,
        warehouseCode: result.warehouseCode,
      },
      ...requestContext(req),
    });

    return NextResponse.json({ ok: true, receipt: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی ثبت ورود کالا معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) {
      return jsonError(error.status, error.message);
    }
    const message = error instanceof Error ? error.message : 'خطا در ثبت ورود کالا.';
    return jsonError(400, message);
  }
}
