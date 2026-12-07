import { NextRequest, NextResponse } from 'next/server';

import { z, ZodError } from 'zod';

import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { zObjectIdString } from '@/lib/z';
import { deleteBrand, updateBrand } from '@/services/catalog/brandService';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const brandUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  // `null` clears the logo; omitting the key leaves it alone.
  mediaId: z.union([zObjectIdString, z.null()]).optional(),
  position: z.number().int().min(0).max(999).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectMongoose();
  const actor = await requirePermission(request, 'catalog:publish');

  const { id } = await params;
  if (!objectIdRegex.test(id)) {
    return NextResponse.json({ error: 'شناسه برند معتبر نیست' }, { status: 400 });
  }

  try {
    const parsed = brandUpdateSchema.parse(await request.json());
    const brand = await updateBrand(id, parsed);
    if (!brand) {
      return NextResponse.json({ error: 'برند پیدا نشد یا تغییری ارسال نشد' }, { status: 404 });
    }

    logAuditLater({
      action: 'update',
      entity: 'brand',
      entityId: id,
      entityLabel: brand.name,
      summary: 'ویرایش برند',
      actor: actorFromUser(actor),
      metadata: { name: brand.name, mediaId: brand.mediaId, position: brand.position },
      ...requestContext(request),
    });

    return NextResponse.json({ data: brand });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? 'ورودی نامعتبر' },
        { status: 400 },
      );
    }
    if (error && typeof error === 'object' && (error as { code?: number }).code === 11000) {
      return NextResponse.json({ error: 'برند دیگری با این نام وجود دارد' }, { status: 409 });
    }
    console.error('Failed to update brand', error);
    return NextResponse.json({ error: 'ویرایش برند با خطا مواجه شد' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await connectMongoose();
  const actor = await requirePermission(request, 'catalog:publish');

  const { id } = await params;
  if (!objectIdRegex.test(id)) {
    return NextResponse.json({ error: 'شناسه برند معتبر نیست' }, { status: 400 });
  }

  try {
    const removed = await deleteBrand(id);
    if (!removed) {
      return NextResponse.json({ error: 'برند پیدا نشد' }, { status: 404 });
    }

    logAuditLater({
      action: 'delete',
      entity: 'brand',
      entityId: id,
      entityLabel: id,
      summary: 'حذف برند',
      actor: actorFromUser(actor),
      ...requestContext(request),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete brand', error);
    return NextResponse.json({ error: 'حذف برند با خطا مواجه شد' }, { status: 500 });
  }
}
