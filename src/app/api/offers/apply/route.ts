import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { validateForCart } from '@/services/orders/offerService';
import { offerApplySchema } from '@/orders/validation/offerSchemas';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { guardPublicWrite } from '@/lib/public-write-guard';

export async function POST(request: NextRequest) {
  const guarded = guardPublicWrite(request, 'offers:apply', 60);
  if (guarded) return guarded;

  await connectMongoose();
  try {
    const json = await request.json();
    const parsed = offerApplySchema.parse(json);
    const result = await validateForCart({
      code: parsed.code,
      userId: parsed.userId,
      subtotal: parsed.subtotal,
      lineItems: parsed.lines,
      now: parsed.now ?? new Date(),
    });
    logAuditLater({
      action: 'other',
      entity: 'offer',
      entityLabel: parsed.code,
      summary: `بررسی کد تخفیف ${parsed.code}`,
      actor: { id: parsed.userId, roles: ['customer'] },
      severity: 'low',
      metadata: { code: parsed.code, subtotal: parsed.subtotal, ok: result.ok },
      ...requestContext(request),
    });

    return NextResponse.json({ data: result });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }
    console.error('Failed to apply offer', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
