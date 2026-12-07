import { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getClientIp } from '@/lib/client-ip';

type Bucket = {
  count: number;
  resetAt: number;
};

const WINDOW_MS = 60_000;
const DEFAULT_MAX_EVENTS = 60;
const MAX_BUCKETS = 1_000;
const buckets = new Map<string, Bucket>();

function cleanupExpiredBuckets(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function isPublicIngestRateLimited(
  req: NextRequest,
  source: string,
  maxEvents = DEFAULT_MAX_EVENTS,
): boolean {
  const now = Date.now();
  cleanupExpiredBuckets(now);

  // Key strictly on the trustworthy client IP (see getClientIp). Mixing in the
  // client-controlled User-Agent previously let header rotation reset the bucket.
  const key = `${source}:${getClientIp(req)}`;
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }

  current.count += 1;
  return current.count > maxEvents;
}

export function noContentNoStore(): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
