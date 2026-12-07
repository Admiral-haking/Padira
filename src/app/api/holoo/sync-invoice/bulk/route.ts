import { NextRequest, NextResponse } from 'next/server';
import { enqueueStandaloneJob } from '@/services/sync/worker-control-client';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const payload = await req.json().catch(() => ({}));
  const dedupeKey = `holoo-invoice-bulk:${JSON.stringify(payload)}:${Math.floor(Date.now() / 60_000)}`;
  const queued = await enqueueStandaloneJob('holoo-invoice-bulk', payload, dedupeKey);
  logAuditLater({
    action: 'other',
    entity: 'holooInvoiceSync',
    summary: 'ثبت ارسال گروهی فاکتور به هلو در سایت',
    actor: actorFromRequestHeaders(req),
    severity: 'high',
    metadata: { requestId: queued.data._id, existing: queued.existing },
    ...requestContext(req),
  });
  return NextResponse.json(
    { ok: true, queued: true, job: queued.data, existing: queued.existing },
    { status: 202 },
  );
}
