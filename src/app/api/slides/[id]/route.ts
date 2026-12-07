import { NextRequest, NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import { deleteSlide, updateSlide } from '@/services/content/slideService';
import { slideUpdateSchema } from '@/content/validation/slideSchema';
import { zObjectIdString } from '@/lib/z';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

const paramsSchema = z.object({ id: zObjectIdString });

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, context: RouteContext) {
  const params = await context.params;
  await connectMongoose();
  const actor = await requirePermission(request, 'catalog:publish');

  const parsedParams = paramsSchema.safeParse(params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: parsedParams.error.flatten() }, { status: 400 });
  }

  try {
    const parsed = slideUpdateSchema.parse(await request.json());
    const slide = await updateSlide(parsedParams.data.id, parsed);
    if (!slide) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    logAuditLater({
      action: 'update',
      entity: 'slide',
      entityId: slide.id,
      entityLabel: slide.href,
      summary: 'ویرایش اسلاید',
      actor: actorFromUser(actor),
      metadata: { href: slide.href, placement: slide.placement, device: slide.device },
      ...requestContext(request),
    });
    return NextResponse.json({ data: slide });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? 'اطلاعات اسلاید معتبر نیست' },
        { status: 400 },
      );
    }
    console.error('Failed to update slide', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const params = await context.params;
  await connectMongoose();
  const actor = await requirePermission(request, 'catalog:publish');

  const parsed = paramsSchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const removed = await deleteSlide(parsed.data.id);
    if (!removed) {
      return NextResponse.json({ error: 'اسلاید پیدا نشد' }, { status: 404 });
    }
    logAuditLater({
      action: 'delete',
      entity: 'slide',
      entityId: parsed.data.id,
      summary: 'حذف اسلاید',
      actor: actorFromUser(actor),
      ...requestContext(request),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete slide', error);
    return NextResponse.json({ error: 'حذف اسلاید با خطا مواجه شد' }, { status: 500 });
  }
}
