import { NextRequest, NextResponse } from 'next/server';

import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import {
  deleteCategory,
  getWithBreadcrumb,
  updateCategory,
} from '@/services/catalog/categoryService';
import { requirePermission } from '@/lib/auth';
import {
  actorFromUser,
  diffChanges,
  logAuditLater,
  requestContext,
} from '@/observability/audit-log';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

function categoryLabel(category: unknown): string {
  const c = (category ?? {}) as Record<string, unknown>;
  return String(c.title ?? c.name ?? c.slug ?? '');
}

export async function GET(_req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const params = await context.params;
  await connectMongoose();
  const category = await getWithBreadcrumb(params.id);
  if (!category) {
    return jsonError(404, 'Category not found');
  }
  return NextResponse.json(category);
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
    const before = await getWithBreadcrumb(params.id);
    const category = await updateCategory(params.id, payload);
    if (!category) {
      return jsonError(404, 'Category not found');
    }
    const touchedFields =
      payload && typeof payload === 'object' ? Object.keys(payload as Record<string, unknown>) : [];
    const changes = diffChanges(
      JSON.parse(JSON.stringify(before ?? {})) as Record<string, unknown>,
      JSON.parse(JSON.stringify(category)) as Record<string, unknown>,
      touchedFields,
    );
    logAuditLater({
      action: 'update',
      entity: 'category',
      entityId: params.id,
      entityLabel: categoryLabel(category),
      summary: changes.length ? `ویرایش ${changes.length} فیلد دسته‌بندی` : undefined,
      actor: actorFromUser(actor),
      changes,
      ...requestContext(req),
    });
    return NextResponse.json({ category });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update category';
    return jsonError(400, message);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const params = await context.params;
  await connectMongoose();
  const actor = await requirePermission(req, 'catalog:publish');
  const before = await getWithBreadcrumb(params.id);
  const success = await deleteCategory(params.id);
  if (!success) {
    return jsonError(400, 'Unable to delete category with existing children');
  }
  logAuditLater({
    action: 'delete',
    entity: 'category',
    entityId: params.id,
    entityLabel: categoryLabel(before),
    summary: 'حذف دسته‌بندی',
    actor: actorFromUser(actor),
    ...requestContext(req),
  });
  return NextResponse.json({ ok: true });
}
