import { NextRequest, NextResponse } from 'next/server';

import { connectMongoose } from '@/lib/mongoose';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { logErrorLater } from '@/observability/error-log';
import { journalMarketplaceWebhook } from '@/services/marketplace/webhook-event-journal';
import { getTapsiShopConfig, isTapsiShopAuthorizationValid } from '@/tapsishop/auth';
import { parseTapsiWebhookPayload } from '@/tapsishop/contracts';

export const runtime = 'nodejs';

export async function GET() {
  const config = getTapsiShopConfig();
  return NextResponse.json({
    ok: true,
    service: 'tapsishop-webhook',
    callbackPath: '/api/tapsishop/webhook',
    configured: config.webhookConfigured,
  });
}

export async function POST(req: NextRequest) {
  const config = getTapsiShopConfig();
  if (!config.webhookConfigured) {
    return NextResponse.json({ ok: false, code: 'TAPSI_WEBHOOK_NOT_CONFIGURED' }, { status: 503 });
  }

  const authorization = req.headers.get('Tapsi-Shop-Hub-Authorization');
  if (!isTapsiShopAuthorizationValid(authorization, config.webhookToken)) {
    logErrorLater({
      level: 'warning',
      category: 'api',
      source: 'tapsishop.webhook.auth',
      message: 'تلاش نامعتبر برای وب‌هوک تپسی‌شاپ',
      route: '/api/tapsishop/webhook',
      method: 'POST',
      metadata: { configured: true },
      ...requestContext(req),
    });
    return NextResponse.json({ ok: false, code: 'TAPSI_WEBHOOK_UNAUTHORIZED' }, { status: 401 });
  }

  const rawBody = await req.text();
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, code: 'TAPSI_WEBHOOK_INVALID_JSON' }, { status: 400 });
  }

  let event;
  try {
    event = parseTapsiWebhookPayload(parsedBody);
  } catch {
    return NextResponse.json({ ok: false, code: 'TAPSI_WEBHOOK_INVALID_PAYLOAD' }, { status: 422 });
  }

  try {
    await connectMongoose();
    const journal = await journalMarketplaceWebhook({
      provider: 'tapsishop',
      eventName: event.eventName,
      eventId: event.eventId,
      rawBody,
      payload: event.payload,
      trusted: true,
    });

    logAuditLater({
      action: 'other',
      entity: 'webhook',
      entityLabel: 'tapsishop',
      summary: `دریافت وب‌هوک تپسی‌شاپ: ${event.eventName}`,
      actor: { name: 'Tapsi Shop Webhook', roles: ['system'] },
      severity: 'low',
      metadata: {
        provider: 'tapsishop',
        eventName: event.eventName,
        duplicate: !journal.inserted,
        eventId: journal.eventId,
      },
      ...requestContext(req),
    });

    return NextResponse.json({
      ok: true,
      succeed: true,
      event: event.eventName,
      eventId: journal.eventId,
      duplicate: !journal.inserted,
      handled: journal.inserted,
    });
  } catch (error) {
    logErrorLater({
      category: 'api',
      source: 'tapsishop.webhook.journal',
      message: 'ثبت وب‌هوک تپسی‌شاپ انجام نشد',
      error,
      route: '/api/tapsishop/webhook',
      method: 'POST',
      metadata: { provider: 'tapsishop', eventName: event.eventName },
      ...requestContext(req),
    });
    return NextResponse.json({ ok: false, code: 'TAPSI_WEBHOOK_RETRYABLE' }, { status: 503 });
  }
}
