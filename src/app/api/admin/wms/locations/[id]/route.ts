import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { deleteLocation, updateLocation } from '@/services/wms/locationService';

export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    await requirePermission(req, 'wms:write');
    const { id } = await context.params;
    const location = await updateLocation(id, await req.json());
    if (!location) return jsonError(404, 'مکان انبار پیدا نشد.');
    return NextResponse.json({ ok: true, location });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی ویرایش مکان معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در ویرایش مکان انبار.');
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    await requirePermission(req, 'wms:write');
    const { id } = await context.params;
    const location = await deleteLocation(id);
    if (!location) return jsonError(404, 'مکان انبار پیدا نشد.');
    return NextResponse.json({ ok: true, location });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در حذف مکان انبار.');
  }
}
