import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { requirePermission } from '@/lib/auth';
import { checkSnappPayEligibility, getPaymentQuality } from '@/services/payments/paymentQuality';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

const eligibilitySchema = z.object({
  gateway: z.literal('snapppay'),
  amountRial: z.coerce.number().int().positive().max(2_000_000_000).default(10_000_000),
});

export async function GET(req: NextRequest) {
  await requirePermission(req, 'orders:read');
  return NextResponse.json({ data: getPaymentQuality() });
}

export async function POST(req: NextRequest) {
  const actor = await requirePermission(req, 'orders:read');

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = eligibilitySchema.parse(body);
    const data = await checkSnappPayEligibility(parsed.amountRial);
    logAuditLater({
      action: 'other',
      entity: 'paymentQuality',
      summary: 'بررسی دستی امکان پرداخت اسنپ‌پی',
      actor: actorFromUser(actor),
      severity: 'low',
      metadata: { gateway: parsed.gateway, amountRial: parsed.amountRial },
      ...requestContext(req),
    });
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal Server Error' },
      { status: 500 },
    );
  }
}
