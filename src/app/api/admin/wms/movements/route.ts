import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { shipStock, adjustStock, transferStock } from '@/services/wms/wmsService';
import { rollbackMovement } from '@/services/wms/inventoryEngine';
import WmsMovementModel from '@/business/model-access/wms/WmsMovement';
import { connectMongoose } from '@/lib/mongoose';
import { wmsMovementOperationSchema } from '@/services/wms/request-schemas';

export const runtime = 'nodejs';

function intParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    await connectMongoose();
    const params = req.nextUrl.searchParams;
    const page = intParam(params.get('page'), 1);
    const limit = Math.min(intParam(params.get('limit'), 30), 100);
    const query: Record<string, unknown> = {};
    if (params.get('type')) query.type = params.get('type');
    if (params.get('variantId')) query.variantId = params.get('variantId');
    if (params.get('binCode')) query.binCode = params.get('binCode');
    if (params.get('barcode')) query.barcode = params.get('barcode');
    const [items, total] = await Promise.all([
      WmsMovementModel.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      WmsMovementModel.countDocuments(query).exec(),
    ]);
    return NextResponse.json({ data: items, meta: { total, page, limit } });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت حرکات موجودی.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'wms:write');
    const body = wmsMovementOperationSchema.parse(await req.json());
    const actorId = user._id.toString();
    let result: unknown;

    if (body.op === 'ship') {
      result = await shipStock({ ...body, actorId });
    } else if (body.op === 'adjust') {
      result = await adjustStock({ ...body, actorId });
    } else if (body.op === 'transfer') {
      result = await transferStock({ ...body, actorId });
    } else {
      result = await rollbackMovement(body.movementId, actorId);
    }

    logAuditLater({
      action: body.op === 'rollback' ? 'delete' : 'update',
      entity: 'wms-movement',
      summary: `WMS ${body.op}`,
      actor: actorFromUser(user),
      metadata: { ...body },
      ...requestContext(req),
    });

    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی عملیات موجودی معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در عملیات موجودی.');
  }
}
