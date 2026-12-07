import { NextRequest, NextResponse } from 'next/server';
import { getClientIp } from './client-ip';

type Bucket = {
  count: number;
  resetAt: number;
};

const WINDOW_MS = 60_000;
const MAX_BUCKETS = 2_000;
const buckets = new Map<string, Bucket>();

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function expectedOrigin(req: NextRequest): string {
  const configured =
    process.env.APP_BASE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  return new URL(configured).origin;
}

function cleanup(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function isRateLimited(req: NextRequest, source: string, maxEvents: number): boolean {
  const now = Date.now();
  cleanup(now);
  // Key strictly on the trustworthy client IP. The old fingerprint mixed in the
  // client-controlled User-Agent, so rotating that header (like rotating XFF)
  // handed out a fresh bucket and defeated the limit.
  const key = `${source}:${getClientIp(req)}`;
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }

  current.count += 1;
  return current.count > maxEvents;
}

export function noStoreJson(body: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json(body, {
    ...init,
    headers: {
      ...NO_STORE_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}

export function guardPublicWrite(
  req: NextRequest,
  source: string,
  maxEvents = 60,
): NextResponse | null {
  const rawOrigin = req.headers.get('origin');
  const origin = normalizeOrigin(rawOrigin);
  // Absence of Origin is valid for server-to-server/internal calls, but a
  // supplied malformed value must not be treated as absence and bypass the
  // browser-origin check.
  if (rawOrigin && !origin) {
    return noStoreJson({ error: 'Forbidden origin' }, { status: 403 });
  }
  if (origin && origin !== expectedOrigin(req)) {
    return noStoreJson({ error: 'Forbidden origin' }, { status: 403 });
  }

  if (isRateLimited(req, source, maxEvents)) {
    return noStoreJson({ error: 'Too many requests' }, { status: 429 });
  }

  return null;
}
