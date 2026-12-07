import { NextRequest, NextResponse } from 'next/server';

import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { syncBslVendorsOrders } from '@/basalaam';
import {
  classifyBasalamEvent,
  handleBasalamStockEvent,
  isDuplicateEvent,
  verifyBasalamWebhook,
} from '@/services/basalaam/webhook-events';
import { journalMarketplaceWebhook } from '@/services/marketplace/webhook-event-journal';

export const runtime = 'nodejs';

/**
 * Public receiver for Basalam webhook events (SDK docs section 12). Basalam POSTs
 * here when a registered event fires. We ack fast (Basalam retries on non-2xx)
 * and process known events best-effort. Registered via the webhook service with
 * url = <site>/api/basalaam/webhook.
 *
 * Two things this endpoint must not do, both of which it used to:
 *
 *  - Act on an UNVERIFIED request. It is reachable from the open internet and an
 *    order event kicks off a full vendor order sync against Basalam's API, which
 *    rate-limits at 429. Anyone could have burned that quota — and with it the
 *    stock pushes that share it — with a curl loop. Work now requires a valid
 *    `BSL_WEBHOOK_SECRET`.
 *  - Repeat that work for every retry of the same event. Basalam retries until
 *    it sees a 2xx, so a slow response used to multiply the syncs.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const rawBody = await req.text();
  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  }

  const { configured, trusted } = verifyBasalamWebhook({
    rawBody,
    secretHeader: req.headers.get('x-webhook-secret'),
    signatureHeader: req.headers.get('x-webhook-signature'),
  });

  const eventName: string =
    payload?.event ?? payload?.event_name ?? payload?.type ?? payload?.data?.event ?? 'unknown';
  const kind = classifyBasalamEvent(String(eventName));
  const eventId = String(
    payload?.id ?? payload?.event_id ?? payload?.data?.id ?? `${eventName}:${rawBody.length}`,
  );

  // An unverified caller is answered, never served. Acking keeps a genuinely
  // misconfigured Basalam from retry-storming us; doing no work keeps a forged
  // request from costing anything. The distinction is recorded either way.
  const mayAct = configured && trusted;
  let duplicate = isDuplicateEvent(`${kind}:${eventId}`);
  let journal: { inserted: boolean; eventId: string } | null = null;
  if (mayAct) {
    try {
      await connectMongoose();
      journal = await journalMarketplaceWebhook({
        provider: 'basalaam',
        eventName: String(eventName),
        eventId,
        rawBody,
        payload,
        trusted,
      });
      // The database journal is authoritative across restarts; the in-memory
      // map remains only as a fast path for repeated deliveries in one process.
      if (!journal.inserted) duplicate = true;
    } catch (error) {
      logErrorLater({ category: 'api', source: 'basalaam.webhook.journal', error });
    }
  }
  let handled: Record<string, unknown> = { acted: false };

  if (mayAct && !duplicate) {
    try {
      await connectMongoose();
      if (kind === 'order') {
        void syncBslVendorsOrders().catch((error) =>
          logErrorLater({ category: 'sync', source: 'basalaam.webhook.order-sync', error }),
        );
        handled = { acted: true, action: 'orders-resync' };
      } else if (kind === 'stock') {
        // Basalam told us one of its listings moved. Record the affected rows;
        // automatic webhooks are observe-only. Explicit admin repair actions use
        // the guarded variant-control/bulk routes instead.
        const result = await handleBasalamStockEvent(payload);
        handled = { acted: false, action: 'stock-drift-observed', ...result };
      }
    } catch (error) {
      logErrorLater({ category: 'api', source: 'basalaam.webhook.receive', error });
    }
  }

  logAuditLater({
    action: 'other',
    entity: 'webhook',
    entityLabel: 'basalaam',
    summary: `دریافت وب‌هوک باسلام: ${eventName}`,
    actor: { name: 'Basalam Webhook', roles: ['system'] },
    severity: mayAct ? 'low' : 'medium',
    metadata: {
      provider: 'basalaam',
      eventName,
      kind,
      duplicate,
      verified: trusted,
      secretConfigured: configured,
      journal,
      ...handled,
    },
    ...requestContext(req),
  });

  if (!configured) {
    // Nothing can be verified, so nothing is done. Say so plainly in the log
    // above rather than silently behaving like the old always-act receiver.
    logErrorLater({
      level: 'warning',
      category: 'api',
      source: 'basalaam.webhook.unconfigured',
      message: 'BSL_WEBHOOK_SECRET تنظیم نشده است؛ رویدادهای باسلام دریافت ولی پردازش نمی‌شوند.',
      metadata: { eventName },
    });
  }

  // Always ack so Basalam doesn't retry a successfully-received event.
  return NextResponse.json({
    ok: true,
    event: eventName,
    handled: mayAct && !duplicate,
    journaled: Boolean(journal),
    duplicate: journal ? !journal.inserted : duplicate,
  });
}
