import { updateDgkPriceById } from '@/services/digikala/price-update';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';

export const runtime = 'nodejs';

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  await requirePermission(req, 'products:write');
  await connectMongoose();
  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }
  try {
    if (!payload?.vendorId || !Number.isFinite(Number(payload?.dgkVariantId))) {
      return jsonError(400, 'vendorId و dgkVariantId لازم است');
    }
    const res = await updateDgkPriceById(
      String(payload.vendorId).trim(),
      Math.floor(Number(payload.dgkVariantId)),
      Number(payload.price),
    );
    logAuditLater({
      action: 'update',
      entity: 'digikalaPrice',
      entityId: String(payload.dgkVariantId ?? ''),
      entityLabel: String(payload.dgkVariantId ?? ''),
      summary: 'تغییر قیمت دیجی‌کالا',
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      changes: [{ field: 'price', after: payload.price }],
      severity: 'high',
      metadata: {
        vendorId: payload.vendorId,
        dgkVariantId: Math.floor(Number(payload.dgkVariantId)),
      },
      ...requestContext(req),
    });
    return NextResponse.json(res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update variant';
    return jsonError(400, message);
  }
}
