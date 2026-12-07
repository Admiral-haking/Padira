import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { guardPublicWrite } from '@/lib/public-write-guard';
import { getAnsweredQuestions, submitQuestion } from '@/services/reviews/questionService';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { revalidateTag, TAGS } from '@/lib/cache';

const schema = z.object({
  productId: z.string().trim().min(1),
  productSlug: z.string().trim().min(1),
  productTitle: z.string().trim().max(300).optional(),
  question: z.string().trim().min(5).max(600),
  askerName: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(20).optional(),
});

/** Public: answered questions for a product. */
export async function GET(request: NextRequest) {
  const productId = new URL(request.url).searchParams.get('productId');
  if (!productId) {
    return NextResponse.json({ error: 'productId_required' }, { status: 400 });
  }
  await connectMongoose();
  const data = await getAnsweredQuestions(productId);
  return NextResponse.json({ data });
}

/** Public: submit a new question (moderated before it appears). */
export async function POST(request: NextRequest) {
  const guarded = guardPublicWrite(request, 'product-questions:create', 10);
  if (guarded) return guarded;

  await connectMongoose();

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const result = await submitQuestion(parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: 400 });
  }

  logAuditLater({
    action: 'create',
    entity: 'product-question',
    entityId: result.id,
    summary: `پرسش جدید برای «${parsed.data.productTitle ?? parsed.data.productSlug}»`,
    actor: { roles: ['customer'] },
    severity: 'low',
    metadata: { productSlug: parsed.data.productSlug },
    ...requestContext(request),
  });

  void revalidateTag(TAGS.PRODUCT(parsed.data.productSlug));

  return NextResponse.json({ data: { id: result.id } }, { status: 201 });
}
