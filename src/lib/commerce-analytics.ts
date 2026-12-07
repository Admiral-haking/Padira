'use client';

import axios from 'axios';

export type CommerceEventName =
  | 'view_item'
  | 'add_to_cart'
  | 'begin_checkout'
  | 'purchase'
  | 'refund';

export type CommerceEventItem = {
  productId?: string;
  variantId?: string;
  sku?: string;
  quantity?: number;
  price?: number;
};

type CommerceEvent = {
  eventId: string;
  name: CommerceEventName;
  currency: 'IRR';
  value?: number;
  items: CommerceEventItem[];
  path: string;
  referrer?: string;
  sessionId: string;
  utm?: Record<string, string>;
  occurredAt: string;
};

const SESSION_KEY = 'commerce:analytics:session:v1';

function id(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function sessionId(): string {
  try {
    const current = window.sessionStorage.getItem(SESSION_KEY);
    if (current) return current;
    const next = id();
    window.sessionStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return id();
  }
}

function utm(): Record<string, string> | undefined {
  const params = new URLSearchParams(window.location.search);
  const values = ['source', 'medium', 'campaign', 'term', 'content']
    .map((key) => [`utm_${key}`, params.get(`utm_${key}`)?.slice(0, 120) ?? ''] as const)
    .filter(([, value]) => value);
  return values.length ? Object.fromEntries(values) : undefined;
}

export function trackCommerceEvent(
  name: CommerceEventName,
  input: { items?: CommerceEventItem[]; value?: number } = {},
): void {
  if (typeof window === 'undefined') return;
  const event: CommerceEvent = {
    eventId: id(),
    name,
    currency: 'IRR',
    value:
      typeof input.value === 'number' && Number.isFinite(input.value) ? input.value : undefined,
    items: (input.items ?? []).slice(0, 50).map((item) => ({
      ...(item.productId ? { productId: String(item.productId).slice(0, 100) } : {}),
      ...(item.variantId ? { variantId: String(item.variantId).slice(0, 100) } : {}),
      ...(item.sku ? { sku: String(item.sku).slice(0, 100) } : {}),
      ...(typeof item.quantity === 'number' && Number.isFinite(item.quantity)
        ? { quantity: Math.max(0, item.quantity) }
        : {}),
      ...(typeof item.price === 'number' && Number.isFinite(item.price)
        ? { price: Math.max(0, item.price) }
        : {}),
    })),
    path: window.location.pathname.slice(0, 300),
    referrer: document.referrer.slice(0, 500) || undefined,
    sessionId: sessionId(),
    utm: utm(),
    occurredAt: new Date().toISOString(),
  };

  const body = JSON.stringify(event);
  try {
    if (typeof navigator.sendBeacon === 'function') {
      const accepted = navigator.sendBeacon(
        '/api/analytics/events',
        new Blob([body], { type: 'application/json' }),
      );
      if (accepted) return;
    }
    void axios.post('/api/analytics/events', event, { timeout: 4000 }).catch(() => undefined);
  } catch {
    // Analytics must never block browsing, cart or checkout.
  }
}
