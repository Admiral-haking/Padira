import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import { moderateQuestion } from '@/services/reviews/questionService';
import { revalidatePath, revalidateTag, TAGS } from '@/lib/cache';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

const schema = z
  .object({
    action: z.enum(['answer', 'reject', 'pending']),
    answer: z.string().trim().min(1).max(1500).optional(),
  })
  .refine((value) => value.action !== 'answer' || Boolean(value.answer), {
    message: 'answer_required',
    path: ['answer'],
  });

/** Admin: answer / reject / reopen a product question. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  await connectMongoose();
  const user = await requirePermission(request, 'orders:write');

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

  const result = await moderateQuestion({
    id,
    action: parsed.data.action,
    answer: parsed.data.answer,
    answeredBy: user._id,
  });

  if (!result.ok) {
    const code = result.reason === 'not_found' ? 404 : 400;
    return NextResponse.json({ error: result.reason }, { status: code });
  }

  if (result.productSlug) {
    void Promise.allSettled([
      revalidateTag(TAGS.PRODUCT(result.productSlug)),
      revalidatePath(`/product/${result.productSlug}`),
    ]);
  }

  logAuditLater({
    action: parsed.data.action === 'answer' ? 'update' : 'other',
    entity: 'product-question',
    entityId: id,
    entityLabel: result.productSlug,
    summary:
      parsed.data.action === 'answer'
        ? 'پاسخ به پرسش محصول'
        : parsed.data.action === 'reject'
          ? 'رد پرسش محصول'
          : 'بازگرداندن پرسش به حالت در انتظار',
    actor: actorFromUser(user),
    changes: [{ field: 'status', after: result.status }],
    metadata: { productSlug: result.productSlug },
    ...requestContext(request),
  });

  return NextResponse.json({ data: { id, status: result.status } });
}
