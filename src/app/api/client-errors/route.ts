import { NextRequest, NextResponse } from 'next/server';
import { logError } from '@/observability/error-log';
import {
  isPublicIngestRateLimited,
  noContentNoStore,
} from '@/observability/public-ingest-rate-limit';

export const runtime = 'nodejs';

// Bound what we persist from an untrusted browser payload — this endpoint is
// public (the error boundary can't authenticate), so cap field sizes and never
// echo anything back. It feeds the same ErrorLog store the admin dashboard reads.
const MAX_MESSAGE = 500;
const MAX_STACK = 4000;
const MAX_ROUTE = 300;
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

function clip(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

/**
 * Ingest a client-side crash from the React error boundary (app/error.tsx). The
 * project already has a full in-house error-log system (model + admin dashboard);
 * this is just the missing public entry point so browser errors land there too,
 * instead of only the user's console.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    if (isPublicIngestRateLimited(req, 'client-errors', 30)) return noContentNoStore();

    const body = await req.json().catch(() => null);
    const message = clip(body?.message, MAX_MESSAGE) ?? 'client error';
    const stack = clip(body?.stack, MAX_STACK);
    const route = clip(body?.route, MAX_ROUTE);
    const digest = clip(body?.digest, 100);

    await logError({
      level: 'error',
      category: 'system',
      source: 'client',
      message,
      route,
      metadata: {
        stack,
        digest,
        userAgent: clip(req.headers.get('user-agent'), 300),
      },
    });

    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch {
    // Never let the reporter itself throw back at the browser.
    return noContentNoStore();
  }
}
