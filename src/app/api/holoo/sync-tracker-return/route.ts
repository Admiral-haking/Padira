import { NextRequest, NextResponse } from 'next/server';

import { syncTrackerReturnToHoloo } from '@/holoo';
import { jsonError } from '@/lib/http';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

/**
 * POST /api/holoo/sync-tracker-return — manually (re)post a canceled/refunded
 * marketplace tracker to Holoo as a return-from-sale invoice (Type=2).
 *
 * Always 200: the body carries { ok, skipped, detail } so the UI can show a
 * precise reason instead of a bare error.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'بدنه درخواست نامعتبر است');
  }
  const trackerId = typeof body?.trackerId === 'string' ? body.trackerId.trim() : '';
  if (!trackerId) return jsonError(400, 'trackerId الزامی است');

  const result = await syncTrackerReturnToHoloo(trackerId);
  logAuditLater({
    action: 'other',
    entity: 'holooTrackerReturnSync',
    entityId: trackerId,
    summary: 'ارسال برگشت سفارش مارکت‌پلیس به هلو',
    actor: actorFromRequestHeaders(req),
    severity: 'high',
    metadata: { trackerId, result },
    ...requestContext(req),
  });
  return NextResponse.json(result);
}
