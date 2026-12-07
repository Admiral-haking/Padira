import { NextRequest, NextResponse } from 'next/server';
import { getAuth } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import {
  isPublicIngestRateLimited,
  noContentNoStore,
} from '@/observability/public-ingest-rate-limit';
import {
  recordCustomerVisit,
  sanitizeCustomerVisitPayload,
} from '@/services/observability/customer-visit';
import { isCustomerMonitoringEnabled } from '@/services/settings/settingsService';
import { getClientIp } from '@/lib/client-ip';

export const runtime = 'nodejs';

function clientIp(req: NextRequest): string | undefined {
  const ip = getClientIp(req);
  return ip === 'unknown' ? undefined : ip;
}

function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return /bot|crawler|spider|crawling|preview|facebookexternalhit|slurp|bingpreview|whatsapp|telegrambot/i.test(
    userAgent,
  );
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const userAgent = req.headers.get('user-agent');
    if (isLikelyBot(userAgent)) return noContentNoStore();
    if (isPublicIngestRateLimited(req, 'customer-visits', 180)) return noContentNoStore();
    const payload = sanitizeCustomerVisitPayload(await req.json().catch(() => null));
    if (!payload) return noContentNoStore();

    await connectMongoose();
    if (!(await isCustomerMonitoringEnabled())) return noContentNoStore();

    let userId: string | undefined;
    try {
      userId = getAuth(req)?.sub;
    } catch {
      userId = undefined;
    }

    await recordCustomerVisit({
      payload,
      userId,
      ip: clientIp(req),
      userAgent: userAgent ?? undefined,
    });

    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch {
    return noContentNoStore();
  }
}
