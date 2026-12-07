import { NextRequest, NextResponse } from 'next/server';

import { logAuditLater, requestContext } from '@/observability/audit-log';
import {
  isPublicIngestRateLimited,
  noContentNoStore,
} from '@/observability/public-ingest-rate-limit';

export const runtime = 'nodejs';

const EVENTS = new Set(['view_item', 'add_to_cart', 'begin_checkout', 'purchase', 'refund']);

function text(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const result = value.trim();
  return result ? result.slice(0, max) : undefined;
}

function number(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (isPublicIngestRateLimited(req, 'commerce-events', 180)) return noContentNoStore();
  const body = await req.json().catch(() => null);
  const eventId = text(body?.eventId, 80);
  const name = text(body?.name, 30);
  const sessionId = text(body?.sessionId, 100);
  if (!eventId || !name || !EVENTS.has(name) || !sessionId || !Array.isArray(body?.items)) {
    return noContentNoStore();
  }

  const items = body.items.slice(0, 50).map((item: Record<string, unknown>) => ({
    productId: text(item?.productId, 100),
    variantId: text(item?.variantId, 100),
    sku: text(item?.sku, 100),
    quantity: number(item?.quantity),
    price: number(item?.price),
  }));

  logAuditLater({
    action: 'other',
    entity: 'commerceEvent',
    entityLabel: name,
    summary: `commerce:${name}`,
    actor: { name: 'first-party analytics', roles: ['system'] },
    severity: 'low',
    metadata: {
      eventId,
      name,
      sessionId,
      currency: body?.currency === 'IRR' ? 'IRR' : undefined,
      value: number(body?.value),
      items,
      path: text(body?.path, 300),
      referrer: text(body?.referrer, 500),
      utm: body?.utm && typeof body.utm === 'object' ? body.utm : undefined,
    },
    ...requestContext(req),
  });
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}
