import { NextRequest, NextResponse } from 'next/server';

import { getSiteConfig } from '@/services/settings/settingsService';
import { validateTorobJwt } from '@/services/torob/auth';
import { TOROB_JSON_HEADERS } from '@/services/torob/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonResponse(body: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json(body, {
    ...init,
    headers: {
      ...TOROB_JSON_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}

function isConnectivityProbe(req: NextRequest): boolean {
  return (
    !req.headers.get('X-Torob-Token') &&
    !req.nextUrl.searchParams.get('timestamp_gt') &&
    !req.nextUrl.searchParams.get('limit')
  );
}

function parseLimit(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1000) return null;
  return Math.floor(parsed);
}

function parseUtcDate(value: string | null): Date | null {
  if (!value || !value.includes('T') || !value.endsWith('Z')) return null;
  const normalized = value.replace(/\.(\d{3})\d{1,3}Z$/, '.$1Z');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function isTorobActionTrackingEnabled(): Promise<boolean> {
  if (process.env.TOROB_ACTION_TRACKING_ENABLED === 'true') return true;
  if (process.env.TOROB_ACTION_TRACKING_ENABLED === 'false') return false;

  const config = await getSiteConfig();
  const values = (config?.values ?? {}) as Record<string, unknown>;
  const value = values.torobActionTrackingEnabled;
  return value === undefined || value === true || value === 'true';
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  if (isConnectivityProbe(req)) {
    return jsonResponse({ success: true, data: [] });
  }

  try {
    await validateTorobJwt(req);
  } catch (error) {
    return jsonResponse(
      { success: false, error: error instanceof Error ? error.message : 'invalid_token' },
      { status: 401 },
    );
  }

  if (!(await isTorobActionTrackingEnabled())) {
    return jsonResponse(
      { success: false, error: 'torob_action_tracking_disabled' },
      { status: 403 },
    );
  }

  const timestampGt = parseUtcDate(req.nextUrl.searchParams.get('timestamp_gt'));
  if (!timestampGt) {
    return jsonResponse(
      { success: false, error: 'timestamp_gt must be a valid ISO 8601 UTC timestamp' },
      { status: 400 },
    );
  }

  const limit = parseLimit(req.nextUrl.searchParams.get('limit'));
  if (!limit) {
    return jsonResponse(
      { success: false, error: 'limit is required and must be between 1 and 1000' },
      { status: 400 },
    );
  }

  return jsonResponse({ success: true, data: [] });
}

export async function HEAD(): Promise<NextResponse> {
  return new NextResponse(null, { status: 200, headers: TOROB_JSON_HEADERS });
}

export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: TOROB_JSON_HEADERS });
}
