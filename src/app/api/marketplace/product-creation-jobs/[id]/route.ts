import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import {
  getStandaloneSyncJob,
  retryStandaloneSyncJob,
} from '@/services/sync/worker-control-client';
import { getBackgroundRequest } from '@/services/sync/background-request-service';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requirePermission(req, 'products:write');
  const { id } = await params;
  const siteRequest = await getBackgroundRequest(id);
  if (siteRequest?.kind === 'marketplace-product-create') {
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
  if (!job) return NextResponse.json({ error: 'job_not_found' }, { status: 404 });
  return NextResponse.json({ ok: true, job });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requirePermission(req, 'products:write');
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (body?.action !== 'retry')
    return NextResponse.json({ error: 'action_invalid' }, { status: 400 });
  return NextResponse.json(await retryStandaloneSyncJob(id), { status: 202 });
}
