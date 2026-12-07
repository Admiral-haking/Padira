import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import {
  getProductType,
  updateProductType,
  deleteProductType,
} from '@/services/catalog/productTypeService';
import { requirePermission } from '@/lib/auth';
import {
  actorFromUser,
  diffChanges,
  logAuditLater,
  requestContext,
} from '@/observability/audit-log';

function serializeProductType(productType: unknown) {
  if (!productType) {
    return null;
  }

  const jsonProductType = JSON.parse(JSON.stringify(productType)) as Record<string, unknown>;
  if (typeof jsonProductType !== 'object' || jsonProductType === null) {
    return null;
  }

  return {
    ...jsonProductType,
    id:
      typeof jsonProductType.id === 'string'
        ? jsonProductType.id
        : typeof jsonProductType._id === 'string'
          ? jsonProductType._id
          : undefined,
  };
}

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const params = await context.params;
  await connectMongoose();
  const productType = await getProductType(params.id);
  if (!productType) {
    return jsonError(404, 'Product type not found');
  }
  const serialized = serializeProductType(productType);
  return NextResponse.json({ productType: serialized });
}

export async function PATCH(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const params = await context.params;
  await connectMongoose();
  const actor = await requirePermission(req, 'catalog:publish');
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }
  try {
    const before = serializeProductType(await getProductType(params.id));
    const productType = await updateProductType(params.id, payload);
    if (!productType) {
      return jsonError(404, 'Product type not found');
    }
    const after = serializeProductType(productType);
    const touchedFields =
      payload && typeof payload === 'object' ? Object.keys(payload as Record<string, unknown>) : [];
    const changes = diffChanges(
      before as Record<string, unknown>,
      after as Record<string, unknown>,
      touchedFields,
    );
    logAuditLater({
      action: 'update',
      entity: 'productType',
      entityId: params.id,
      entityLabel: String((after as Record<string, unknown> | null)?.name ?? ''),
      summary: changes.length ? `ویرایش ${changes.length} فیلد نوع محصول` : undefined,
      actor: actorFromUser(actor),
      changes,
      ...requestContext(req),
    });
    return NextResponse.json({ productType: after });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update product type';
    return jsonError(400, message);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const params = await context.params;
  await connectMongoose();
  const actor = await requirePermission(req, 'catalog:publish');
  const before = serializeProductType(await getProductType(params.id));
  const success = await deleteProductType(params.id);
  if (!success) {
    return jsonError(400, 'Cannot delete product type with existing products');
  }
  logAuditLater({
    action: 'delete',
    entity: 'productType',
    entityId: params.id,
    entityLabel: String((before as Record<string, unknown> | null)?.name ?? ''),
    summary: 'حذف نوع محصول',
    actor: actorFromUser(actor),
    ...requestContext(req),
  });
  return NextResponse.json({ ok: true });
}
