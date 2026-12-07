import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyReviewRequest } from '@/services/reviews/reviewService';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { guardPublicWrite } from '@/lib/public-write-guard';

const schema = z.object({
  token: z.string().trim().min(10, 'invalid_token'),
});

function mapStatus(reason: string): number {
  switch (reason) {
    case 'not_found':
    case 'invoice_missing':
      return 404;
    case 'expired':
      return 410;
    case 'already_submitted':
      return 409;
    default:
      return 400;
  }
}

export async function POST(request: NextRequest) {
  const guarded = guardPublicWrite(request, 'reviews:verify', 60);
  if (guarded) return guarded;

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

  const { token } = parsed.data;
  const result = await verifyReviewRequest(token);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: mapStatus(result.reason) });
  }

  logAuditLater({
    action: 'other',
    entity: 'reviewRequest',
    summary: 'بررسی لینک ثبت نظر',
    actor: { roles: ['customer'] },
    severity: 'low',
    metadata: { tokenSuffix: token.slice(-6) },
    ...requestContext(request),
  });

  return NextResponse.json({ data: result.data });
}
