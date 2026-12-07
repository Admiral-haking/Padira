import { NextRequest, NextResponse } from 'next/server';
import { getStandaloneSyncJob } from '@/services/sync/worker-control-client';
import { getBackgroundRequest } from '@/services/sync/background-request-service';

export const runtime = 'nodejs';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const siteRequest = await getBackgroundRequest(id);
  if (siteRequest?.kind === 'holoo-invoice-bulk') {
    return NextResponse.json({
      ok: true,
      job: {
        _id: String(siteRequest._id),
        status: siteRequest.status,
        payload: siteRequest.payload,
        result: siteRequest.result,
      },
    });
  }
  const job = await getStandaloneSyncJob(id);
  if (!job || job.type !== 'holoo-invoice-bulk') {
    return NextResponse.json({ error: 'job_not_found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, job });
}
