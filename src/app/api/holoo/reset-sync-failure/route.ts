import { NextRequest, NextResponse } from 'next/server';

import { clearHolooSyncFailure } from '@/services/holoo/sync-failure-note';
import { jsonError } from '@/lib/http';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

/**
 * POST /api/holoo/reset-sync-failure — clear a Holoo retry note for one
 * document after an operator fixes its mapping/data, so it re-enters the
 * automatic retry queue immediately.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'بدنه درخواست نامعتبر است');
  }

  const markerKey = typeof body?.markerKey === 'string' ? body.markerKey.trim() : '';
  if (!markerKey) return jsonError(400, 'markerKey الزامی است');

  await clearHolooSyncFailure(markerKey);

  logAuditLater({
    action: 'other',
    entity: 'holooSyncFailureReset',
    entityId: markerKey,
    summary: 'ریست خطای همگام‌سازی هلو',
    actor: actorFromRequestHeaders(req),
    severity: 'high',
    metadata: { markerKey },
    ...requestContext(req),
  });

  return NextResponse.json({ ok: true, markerKey });
}
