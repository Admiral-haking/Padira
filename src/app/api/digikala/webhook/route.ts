import { logErrorLater } from '@/observability/error-log';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { connectMongoose } from '@/lib/mongoose';
import { journalMarketplaceWebhook } from '@/services/marketplace/webhook-event-journal';
import { verifyDigikalaWebhook } from '@/services/digikala/webhook-security';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

// NOTE: Digikala's webhook has NO price-change event (event types per the docs:
// product_variant_status_change, order_shipment, seller_package_status_change,
// commission_change, *_moderation). Two-way PRICE sync is therefore done in the
// periodic variant sync, not here. This endpoint just records received events.

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'digikala-webhook',
    callbackPath: '/api/digikala/webhook',
  });
}

export async function POST(req: NextRequest) {
  const contentType = req.headers.get('content-type') || '';
  const rawBody = await req.text();
  let payload: unknown;

  if (contentType.includes('application/json')) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = null;
    }
  } else {
    payload = rawBody;
  }

  const eventName =
    typeof payload === 'object' && payload !== null
      ? String(
          (payload as Record<string, unknown>).event ??
            (payload as Record<string, unknown>).type ??
            'unknown',
        )
      : 'unknown';
  const verification = verifyDigikalaWebhook({
    rawBody,
    secretHeader: req.headers.get('x-webhook-secret'),
    signatureHeader: req.headers.get('x-signature') ?? req.headers.get('x-digikala-signature'),
  });
  let journal: { inserted: boolean; eventId: string } | null = null;
  try {
    await connectMongoose();
    journal = await journalMarketplaceWebhook({
      provider: 'digikala',
      eventName,
      eventId: req.headers.get('x-event-id') ?? req.headers.get('x-request-id'),
      rawBody,
      payload: verification.trusted ? payload : { redacted: true },
      trusted: verification.trusted,
    });
  } catch (error) {
    logErrorLater({ category: 'api', source: 'digikala.webhook.journal', error });
  }

  // A received webhook is informational, not an error — log at info level so it
  // doesn't pollute the error view.
  logErrorLater({
    level: 'info',
    category: 'api',
    source: 'digikala.webhook',
    message: 'digikala_webhook_received',
    route: req.nextUrl.pathname,
    method: req.method,
    metadata: {
      contentType,
      response: { ok: true },
      journal,
      headers: {
        userAgent: req.headers.get('user-agent'),
        signature: req.headers.get('x-signature') ?? req.headers.get('x-digikala-signature'),
      },
      webhookConfigured: verification.configured,
      webhookTrusted: verification.trusted,
    },
  });

  logAuditLater({
    action: 'other',
    entity: 'webhook',
    entityLabel: 'digikala',
    summary: 'دریافت وب‌هوک دیجی‌کالا',
    actor: { name: 'Digikala Webhook', roles: ['system'] },
    severity: 'low',
    metadata: {
      provider: 'digikala',
      contentType,
      webhookConfigured: verification.configured,
      webhookTrusted: verification.trusted,
      signature: req.headers.get('x-signature') ?? req.headers.get('x-digikala-signature'),
    },
    ...requestContext(req),
  });

  return NextResponse.json({
    ok: true,
    journaled: Boolean(journal),
    duplicate: journal ? !journal.inserted : undefined,
  });
}
