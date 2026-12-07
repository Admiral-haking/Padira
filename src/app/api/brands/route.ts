import { NextRequest, NextResponse } from 'next/server';
import { z, ZodError } from 'zod';

import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { zObjectIdString } from '@/lib/z';
import { createBrand, listBrands } from '@/services/catalog/brandService';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

const brandCreateSchema = z.object({
  name: z.string().trim().min(1, 'نام برند الزامی است').max(120),
  // Optional: a brand without artwork still renders, as a typographic tile.
  mediaId: z.preprocess((value) => {
    if (value === null || typeof value === 'undefined') return undefined;
    const normalized = String(value).trim();
    return normalized.length > 0 ? normalized : undefined;
  }, zObjectIdString.optional()),
  position: z.coerce.number().int().min(0).max(999).optional(),
});

export async function GET() {
  await connectMongoose();
  const brands = await listBrands();
  return NextResponse.json(
    { data: brands },
    {
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      },
    },
  );
}

export async function POST(request: NextRequest) {
  await connectMongoose();
  const actor = await requirePermission(request, 'catalog:publish');

  try {
    const json = await request.json();
    const parsed = brandCreateSchema.parse(json);
    const brand = await createBrand(parsed);

    logAuditLater({
      action: 'create',
      entity: 'brand',
      entityId: brand.id,
      entityLabel: brand.name,
      summary: 'ایجاد برند',
      actor: actorFromUser(actor),
      metadata: { name: brand.name, mediaId: brand.mediaId },
      ...requestContext(request),
    });

    return NextResponse.json({ data: brand }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? 'ورودی نامعتبر' },
        { status: 400 },
      );
    }
    // The slug index is unique, so a duplicate name surfaces here rather than
    // silently creating a second tile for the same brand.
    if (error && typeof error === 'object' && (error as { code?: number }).code === 11000) {
      return NextResponse.json({ error: 'این برند قبلاً ثبت شده است' }, { status: 409 });
    }
    console.error('Failed to create brand', error);
    return NextResponse.json({ error: 'ثبت برند با خطا مواجه شد' }, { status: 500 });
  }
}
