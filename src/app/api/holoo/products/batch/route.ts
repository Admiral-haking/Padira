import { NextRequest, NextResponse } from 'next/server';
import { executeSiteRequest } from '@/services/sync/site-request-executor';
import { runSiteHolooProductBatch } from '@/services/holoo/bulk-sync';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const payload = await req.json().catch(() => ({}));
  const execution = await executeSiteRequest({
    requestKey: `site:holoo-product-batch:${JSON.stringify(payload)}:${Math.floor(Date.now() / 60_000)}`,
    kind: 'holoo-product-batch',
    payload,
    run: () => runSiteHolooProductBatch(payload),
  });
  logAuditLater({
    action: 'other',
    entity: 'holooProduct',
    summary: 'ثبت ارسال گروهی کالا به هلو در سایت',
    actor: actorFromRequestHeaders(req),
    severity: 'high',
    metadata: { requestId: execution.requestId },
    ...requestContext(req),
  });
  return NextResponse.json(
    {
      ok: true,
      queued: false,
      executor: 'site-request',
      job: {
        _id: execution.requestId,
        status: execution.result ? 'succeeded' : 'accepted',
        result: execution.result,
        payload,
      },
      existing: execution.existing,
    },
    { status: 202 },
  );
}
