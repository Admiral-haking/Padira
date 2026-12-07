import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import { slideCreateSchema } from '@/content/validation/slideSchema';
import { createSlide, listSlides } from '@/services/content/slideService';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

export async function GET(request: NextRequest) {
  await connectMongoose();
  await requirePermission(request, 'catalog:publish');
  const slides = await listSlides();
  return NextResponse.json(
    { data: slides },
    {
      headers: {
        // `no-store`, not the previous `public, max-age=60`. This listing feeds
        // the admin table and includes inactive slides, so it must reflect a
        // write immediately — and the client cannot opt out on its own:
        // `axiosRequest` maps onto axios/XHR and silently drops the
        // `cache: 'no-store'` its fetcher passes, so the browser was serving a
        // minute-old body and the table kept showing the pre-edit state.
        // The storefront does not read this route; it goes through
        // `loadSlides()` against the DB with its own tag-based cache.
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function POST(request: NextRequest) {
  await connectMongoose();
  const actor = await requirePermission(request, 'catalog:publish');

  try {
    const json = await request.json();
    const parsed = slideCreateSchema.parse(json);
    const slide = await createSlide(parsed);
    logAuditLater({
      action: 'create',
      entity: 'slide',
      entityId: slide.id,
      entityLabel: slide.href,
      summary: 'ایجاد اسلاید',
      actor: actorFromUser(actor),
      metadata: { href: slide.href, mediaDesktopId: slide.mediaDesktopId },
      ...requestContext(request),
    });
    return NextResponse.json({ data: slide }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? 'اطلاعات اسلاید معتبر نیست' },
        { status: 400 },
      );
    }
    console.error('Failed to create slide', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
