import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requestStockNotification } from '@/services/notifications/stockNotificationService';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { guardPublicWrite } from '@/lib/public-write-guard';

const schema = z.object({
  kind: z.enum(['stock', 'price_drop']).optional(),
  productId: z.string().trim().min(1),
  productSlug: z.string().trim().min(1),
  productTitle: z.string().trim().max(300).optional(),
  variantId: z.string().trim().optional(),
  phone: z.string().trim().min(8).max(20),
  targetPrice: z.number().nonnegative().optional(),
  currentPrice: z.number().nonnegative().optional(),
});

function mapStatus(reason: string): number {
  switch (reason) {
    case 'invalid_phone':
    case 'invalid_product':
      return 400;
    default:
      return 500;
  }
}

export async function POST(request: NextRequest) {
  const guarded = guardPublicWrite(request, 'stock-notifications:create', 10);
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

  const result = await requestStockNotification(parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: mapStatus(result.reason) });
  }

  logAuditLater({
    action: 'create',
    entity: 'stock-notification',
    summary:
      parsed.data.kind === 'price_drop'
        ? `درخواست اطلاع کاهش قیمت برای «${parsed.data.productTitle ?? parsed.data.productSlug}»`
        : `درخواست اطلاع موجودی برای «${parsed.data.productTitle ?? parsed.data.productSlug}»`,
    actor: { roles: ['customer'] },
    severity: 'low',
    metadata: {
      productSlug: parsed.data.productSlug,
      kind: parsed.data.kind ?? 'stock',
      created: result.created,
    },
    ...requestContext(request),
  });

  return NextResponse.json({ data: { created: result.created } });
}
