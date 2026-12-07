import { createHmac, timingSafeEqual } from 'node:crypto';

import BslVariantModel from '@/models/basalaam/variants';
import { logErrorLater } from '@/observability/error-log';
import { shouldApplyExternalMarketplaceDrift } from '@/services/marketplace/external-drift-policy';
import { bslGetProduct } from './core';
import { getVendors } from '@/services/settings/vendorService';

/**
 * Basalam webhook plumbing that does not belong in the route handler.
 *
 * The receiver is a PUBLIC endpoint that can trigger real work (an order re-sync
 * hits Basalam's API, which rate-limits at 429). Anything reachable from the
 * open internet that costs us API quota needs an authenticity check and a
 * throttle; this module owns both, plus the product/stock event handling that
 * the receiver previously had no answer for.
 */

/**
 * Verify the request really came from Basalam.
 *
 * Two accepted shapes, because Basalam's webhook creation lets us choose the
 * headers it sends (`request_headers` on CreateWebhookRequest):
 *  - a shared secret echoed verbatim in `x-webhook-secret`, or
 *  - an HMAC-SHA256 of the raw body in `x-webhook-signature`.
 *
 * When `BSL_WEBHOOK_SECRET` is unset the check cannot be performed. It then
 * FAILS CLOSED for anything that costs API quota (see `isTrusted` callers) — an
 * unauthenticated caller may still be acked, but must not make us do work.
 */
export function verifyBasalamWebhook(input: {
  rawBody: string;
  secretHeader?: string | null;
  signatureHeader?: string | null;
}): { configured: boolean; trusted: boolean } {
  const secret = process.env.BSL_WEBHOOK_SECRET?.trim();
  if (!secret) return { configured: false, trusted: false };

  const provided = input.secretHeader?.trim();
  if (provided && safeEqual(provided, secret)) return { configured: true, trusted: true };

  const signature = input.signatureHeader?.trim();
  if (signature) {
    const expected = createHmac('sha256', secret).update(input.rawBody, 'utf8').digest('hex');
    if (safeEqual(signature.replace(/^sha256=/i, ''), expected)) {
      return { configured: true, trusted: true };
    }
  }

  return { configured: true, trusted: false };
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  // timingSafeEqual throws on length mismatch, which would itself leak length.
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Event kinds we actually act on, derived from whatever naming Basalam uses. */
export type BasalamEventKind = 'order' | 'stock' | 'chat' | 'unknown';

export function classifyBasalamEvent(eventName: string): BasalamEventKind {
  const lower = eventName.toLowerCase();
  if (lower.includes('order') || lower.includes('parcel') || lower.includes('invoice')) {
    return 'order';
  }
  // Basalam's documented event list only names CHAT_RECEIVED_MESSAGE; the real
  // list is whatever `GET /v1/events` returns, so match on meaning rather than
  // on an id we would have to guess.
  if (
    lower.includes('stock') ||
    lower.includes('inventory') ||
    lower.includes('product') ||
    lower.includes('variation')
  ) {
    return 'stock';
  }
  if (lower.includes('chat') || lower.includes('message')) return 'chat';
  return 'unknown';
}

/**
 * Collapse repeats. Basalam retries until it gets a 2xx, and an order event
 * previously kicked off a FULL vendor order sync every time — a handful of
 * retries could put us straight into the 429s we already fight.
 */
const recentEvents = new Map<string, number>();
const DEDUPE_WINDOW_MS = 60_000;
const MAX_TRACKED_EVENTS = 500;

export function isDuplicateEvent(key: string, now = Date.now()): boolean {
  for (const [seen, at] of recentEvents) {
    if (now - at > DEDUPE_WINDOW_MS) recentEvents.delete(seen);
  }
  if (recentEvents.size > MAX_TRACKED_EVENTS) recentEvents.clear();
  const previous = recentEvents.get(key);
  recentEvents.set(key, now);
  return previous !== undefined && now - previous <= DEDUPE_WINDOW_MS;
}

/**
 * Ids Basalam might use to point at the product whose stock moved.
 *
 * The payload shape for a stock event is not in the docs, so this walks the
 * object for the key names Basalam uses elsewhere rather than assuming one
 * layout. A bare `id` is deliberately NOT collected — in Basalam payloads that
 * is as likely to be the event's own id as the product's.
 */
const PRODUCT_ID_KEYS = new Set(['product_id', 'productId', 'productid']);

export function extractProductIds(payload: unknown): number[] {
  const found = new Set<number>();
  const visit = (node: unknown, depth: number) => {
    if (!node || typeof node !== 'object' || depth > 5) return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, depth + 1);
      return;
    }
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (PRODUCT_ID_KEYS.has(key.toLowerCase())) {
        const parsed = Number(value);
        if (Number.isFinite(parsed) && parsed > 0) found.add(Math.floor(parsed));
      }
      visit(value, depth + 1);
    }
  };
  visit(payload, 0);
  return [...found];
}

/**
 * A stock change happened on Basalam's side. Record the affected mappings for
 * reconciliation, but do not overwrite Basalam from an incoming webhook. The
 * provider may have a legitimate manual/order-side change, and a webhook is
 * evidence of drift rather than an operator instruction to mutate it.
 */
export async function handleBasalamStockEvent(payload: unknown): Promise<{
  products: number;
  variantsObserved: number;
  variantsPushed: number;
  mutationMode: 'observe';
}> {
  const productIds = extractProductIds(payload);
  if (!productIds.length)
    return { products: 0, variantsObserved: 0, variantsPushed: 0, mutationMode: 'observe' };

  const rows = await BslVariantModel.find(
    { bslProductId: { $in: productIds } },
    { variantId: 1, barcode: 1, bslProductId: 1 },
  ).lean();

  const variantIds = Array.from(
    new Set(rows.map((row) => (row.variantId ? String(row.variantId) : '')).filter(Boolean)),
  );

  const mutationMode = shouldApplyExternalMarketplaceDrift() ? 'apply' : 'observe';
  // `apply` is intentionally unreachable here: this function is only called by
  // the public provider webhook. Explicit admin actions use their own guarded
  // mutation routes and never pass through this automatic receiver.
  if (mutationMode === 'observe' && variantIds.length) {
    logErrorLater({
      level: 'info',
      category: 'sync',
      source: 'basalaam.webhook.stock-drift-observed',
      message: 'تغییر موجودی باسلام مشاهده شد؛ اصلاح خودکار انجام نشد.',
      metadata: {
        productIds,
        variantIds: variantIds.slice(0, 50),
        variantsObserved: variantIds.length,
        mutationMode,
      },
    });
  }

  return {
    products: productIds.length,
    variantsObserved: variantIds.length,
    variantsPushed: 0,
    mutationMode: 'observe',
  };
}

/** Read one product back from Basalam, for diagnosis of a stock event. */
export async function readBasalamProductSnapshot(productId: number) {
  const vendors = await getVendors('basalaam');
  const vendorId = vendors[0];
  if (!vendorId) return null;
  try {
    return await bslGetProduct(vendorId, productId);
  } catch (error) {
    logErrorLater({
      category: 'sync',
      source: 'basalaam.webhook.product-read',
      error,
      metadata: { productId },
    });
    return null;
  }
}
