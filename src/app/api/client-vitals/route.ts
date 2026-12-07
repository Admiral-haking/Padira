import { NextRequest, NextResponse } from 'next/server';

import { logError } from '@/observability/error-log';
import {
  isPublicIngestRateLimited,
  noContentNoStore,
} from '@/observability/public-ingest-rate-limit';

export const runtime = 'nodejs';

const ALLOWED_METRICS = new Set(['CLS', 'FCP', 'FID', 'INP', 'LCP', 'TTFB']);
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

function clip(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function finiteNumber(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    if (isPublicIngestRateLimited(req, 'client-vitals', 120)) return noContentNoStore();

    const body = await req.json().catch(() => null);
    const name = clip(body?.name, 20);
    const value = finiteNumber(body?.value);
    if (!name || !ALLOWED_METRICS.has(name) || typeof value !== 'number') {
      return noContentNoStore();
    }

    await logError({
      level: body?.rating === 'poor' ? 'warning' : 'info',
      category: 'system',
      source: 'web-vitals',
      message: `web-vital:${name}:${clip(body?.rating, 20) ?? 'unknown'}`,
      route: clip(body?.route, 300),
      metadata: {
        id: clip(body?.id, 120),
        name,
        value,
        rating: clip(body?.rating, 20),
        delta: finiteNumber(body?.delta),
        navigationType: clip(body?.navigationType, 50),
        userAgent: clip(req.headers.get('user-agent'), 300),
      },
    });

    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch {
    return noContentNoStore();
  }
}
