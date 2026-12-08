import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import {
  cancelStandaloneSyncJob,
  enqueueStandaloneJob,
  getStandaloneSyncJob,
  retryStandaloneSyncJob,
} from '@/services/sync/worker-control-client';
import { getBackgroundRequest } from '@/services/sync/background-request-service';
import { buildDigikalaTransferJobView } from '@/services/digikala/transfer-job-status';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED, padiraCatalogSyncMessage } from '@/config/padira';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requirePermission(req, 'products:write');
  const { id } = await params;
  const siteRequest = await getBackgroundRequest(id);
  if (siteRequest && ['bulk-variant-edit', 'digikala-transfer-chunk'].includes(siteRequest.kind)) {
    const result = siteRequest.result as {
      total?: number;
      succeeded?: number;
      failed?: unknown[];
      variantResults?: unknown[];
    } | null;
    const isTransfer = siteRequest.kind === 'digikala-transfer-chunk';
    const transferView = isTransfer
      ? buildDigikalaTransferJobView({
          transportStatus: siteRequest.status,
          result: result ?? undefined,
          lastError: siteRequest.lastError,
          expectedCount: Array.isArray(siteRequest.payload?.variants)
            ? siteRequest.payload.variants.length
            : (result?.variantResults?.length ?? 0),
        })
      : null;
    return NextResponse.json({
      ok: true,
      job: {
        _id: String(siteRequest._id),
        status: transferView?.status ?? siteRequest.status,
        executor: siteRequest.executor,
        attempts: siteRequest.attempts,
        acceptedAt: siteRequest.acceptedAt,
        completedAt: siteRequest.completedAt,
        updatedAt: siteRequest.updatedAt,
        payload: siteRequest.payload,
        result: transferView?.result ?? result,
        progress:
          transferView?.progress ??
          (result
            ? {
                total: result.total ?? 0,
                completed: result.total ?? 0,
                succeeded: result.succeeded ?? 0,
                failed: result.failed?.length ?? 0,
              }
            : undefined),
        transportStatus: transferView?.transportStatus,
      },
    });
  }
  const job = await getStandaloneSyncJob(id);
  if (!job) return NextResponse.json({ error: 'job_not_found' }, { status: 404 });
  const isTransfer = job.type === 'digikala-transfer-chunk';
  const transferView = isTransfer
    ? buildDigikalaTransferJobView({
        transportStatus: job.status,
        result: job.result,
        lastError: job.lastError,
        expectedCount: Array.isArray(job.payload?.variants) ? job.payload.variants.length : 0,
        progress: job.progress,
      })
    : null;
  return NextResponse.json({
    ok: true,
    job: transferView
      ? {
          ...job,
          status: transferView.status,
          result: transferView.result,
          progress: transferView.progress,
          transportStatus: transferView.transportStatus,
        }
      : job,
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requirePermission(req, 'products:write');
  const { id } = await params;
  const action = String((await req.json().catch(() => ({})))?.action ?? '');
  if (action === 'cancel') return NextResponse.json(await cancelStandaloneSyncJob(id));
  if (action === 'retry') {
    if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
      return NextResponse.json({ error: padiraCatalogSyncMessage() }, { status: 409 });
    }
    return NextResponse.json(await retryStandaloneSyncJob(id));
  }
  if (action === 'retry-failed') {
    if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
      return NextResponse.json({ error: padiraCatalogSyncMessage() }, { status: 409 });
    }
    const siteRequest = await getBackgroundRequest(id);
    if (siteRequest?.kind === 'bulk-variant-edit') {
      const result = siteRequest.result as { failed?: Array<{ id?: unknown }> } | null;
      const ids = Array.isArray(result?.failed)
        ? result.failed.map((item) => String(item.id ?? '').trim()).filter(Boolean)
        : [];
      const updates = siteRequest.payload?.updates;
      if (!ids.length || !updates || typeof updates !== 'object')
        return NextResponse.json({ error: 'retry_failed_items_unavailable' }, { status: 409 });
      const queued = await enqueueStandaloneJob(
        'bulk-variant-edit',
        { ids: Array.from(new Set(ids)), updates, sync: siteRequest.payload?.sync === true },
        `bulk-variant-edit:retry:${id}:${ids.join(',')}`,
      );
      return NextResponse.json({ ok: true, queued: true, job: queued.data }, { status: 202 });
    }
    const job = await getStandaloneSyncJob(id);
    const failed = Array.isArray(job?.result?.failed)
      ? (job.result!.failed as Array<{ id?: string }>)
      : [];
    const ids = failed.map((item) => String(item.id ?? '')).filter(Boolean);
    const updates = job?.payload?.updates;
    if (!ids.length || !updates || typeof updates !== 'object')
      return NextResponse.json({ error: 'retry_failed_items_unavailable' }, { status: 409 });
    const queued = await enqueueStandaloneJob(
      'bulk-variant-edit',
      { ids, updates, sync: job?.payload?.sync === true },
      `bulk-variant-edit:retry:${id}:${ids.join(',')}`,
    );
    return NextResponse.json({ ok: true, queued: true, job: queued.data }, { status: 202 });
  }
  return NextResponse.json({ error: 'invalid_job_action' }, { status: 400 });
}
