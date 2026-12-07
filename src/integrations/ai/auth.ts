import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export const AI_PROTOCOL_VERSION = '1.0.0';
export const AI_ECOSYSTEM_ID = 'unified-commerce-ecosystem';
export const AI_COMPONENT_ID = 'padira-site';
export const AI_COMPONENT_TYPE = 'storefront';

const READ_SCOPES = new Set([
  'integration:manifest',
  'integration:schema',
  'integration:catalog',
  'integration:orders',
  'integration:inventory',
  'integration:ledger',
  'integration:jobs',
  'integration:events',
  'integration:health',
]);
const rateBuckets = new Map<string, { startedAt: number; count: number }>();

export function requireAiIntegration(req: NextRequest, scope: string): NextResponse | null {
  if (process.env.AI_INTEGRATION_ENABLED === 'false')
    return NextResponse.json(
      { error: 'integration_disabled' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  const configured = process.env.AI_INTEGRATION_API_KEY;
  const supplied = req.headers.get('x-integration-api-key');
  if (!configured || !supplied)
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const left = Buffer.from(supplied);
  const right = Buffer.from(configured);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const scopes = (process.env.AI_INTEGRATION_SCOPES ?? 'integration:manifest,integration:health')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  if (!READ_SCOPES.has(scope) || !scopes.includes(scope)) {
    return NextResponse.json({ error: 'forbidden', requiredScope: scope }, { status: 403 });
  }
  const now = Date.now();
  const key = `${req.headers.get('x-real-ip') ?? 'private-client'}:${scope}`;
  const current = rateBuckets.get(key);
  const windowMs = 60_000;
  const max = Math.max(1, Number(process.env.AI_INTEGRATION_RATE_LIMIT_PER_MINUTE ?? 60) || 60);
  const bucket =
    !current || now - current.startedAt >= windowMs
      ? { startedAt: now, count: 1 }
      : { startedAt: current.startedAt, count: current.count + 1 };
  rateBuckets.set(key, bucket);
  if (bucket.count > max)
    return NextResponse.json(
      {
        error: 'rate_limited',
        retryAfterSeconds: Math.ceil((bucket.startedAt + windowMs - now) / 1000),
      },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil((bucket.startedAt + windowMs - now) / 1000)) },
      },
    );
  if (rateBuckets.size > 1000)
    for (const [entry, value] of rateBuckets)
      if (now - value.startedAt >= windowMs) rateBuckets.delete(entry);
  return null;
}
