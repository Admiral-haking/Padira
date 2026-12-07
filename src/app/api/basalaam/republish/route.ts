import { NextRequest, NextResponse } from 'next/server';

import { connectMongoose } from '@/lib/mongoose';
import { requirePermission, HttpError } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { bslBulkRepublishAndSyncPrice } from '@/services/basalaam/bulkRepublish';
import { listBackgroundRequests } from '@/services/sync/background-request-service';
import { enqueueStandaloneJob } from '@/services/sync/worker-control-client';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';
// Only the dry-run preview runs in-request; the real apply is a background job.
export const maxDuration = 120;

/**
 * GET /api/basalaam/republish?vendorId=...
 * Latest bulk-republish job for the vendor, so the panel can poll its progress
 * (and show it again after a page refresh — the job lives in the queue).
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission(req, 'products:write');
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message);
    throw err;
  }
  const vendorId = new URL(req.url).searchParams.get('vendorId')?.trim();
  if (!vendorId) return jsonError(400, 'vendorId لازم است');
  await connectMongoose();
  const job =
    (await listBackgroundRequests({ kinds: ['basalaam-bulk-republish'], limit: 200 })).find(
      (row) => String((row.payload as Record<string, unknown>)?.vendorId ?? '') === vendorId,
    ) ?? null;
  const normalized = job
    ? {
        _id: String(job._id),
        type: job.kind,
        status: job.status,
        payload: job.payload,
        result: job.result,
        lastError: job.lastError,
      }
    : null;
  return NextResponse.json({ job: normalized });
}

/**
 * POST /api/basalaam/republish  { vendorId, dryRun? }
 * - dryRun: true  → run a quick preview in-request (nothing sent to Basalam).
 * - otherwise     → enqueue a background job that takes every linked product out
 *   of the archive and syncs each variation's primary_price/stock to the site.
 *   The job is processed by the worker and survives timeouts/restarts (retried).
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission(req, 'products:write');
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message);
    throw err;
  }

  const body = await req.json().catch(() => ({}));
  const vendorId = typeof body?.vendorId === 'string' ? body.vendorId.trim() : '';
  const dryRun = body?.dryRun === true;
  if (!vendorId) return jsonError(400, 'vendorId لازم است');

  await connectMongoose();

  // Preview — quick, in-request, changes nothing.
  if (dryRun) {
    try {
      const result = await bslBulkRepublishAndSyncPrice(vendorId, true);
      return NextResponse.json({ dryRun: true, result });
    } catch (err: any) {
      const status = err?.code === 'BSL_TOKEN_NOT_FOUND' ? 401 : err?.status || 500;
      return NextResponse.json({ error: err?.message || 'خطا در محاسبهٔ پیش‌نمایش' }, { status });
    }
  }

  // Apply — enqueue a background job (one per vendor at a time).
  try {
    const enqueued = await enqueueStandaloneJob(
      'basalaam-bulk-republish',
      { vendorId },
      `basalaam-bulk-republish:${vendorId}:${Math.floor(Date.now() / 60_000)}`,
    );
    logAuditLater({
      action: 'update',
      entity: 'basalaamVariant',
      entityId: String(vendorId),
      entityLabel: `باسلام ${vendorId}`,
      summary: 'صف خروج گروهی از بایگانی + همگام‌سازی قیمت',
      actor: actorFromRequestHeaders(req),
      severity: 'high',
      metadata: { vendorId, jobId: enqueued.data._id, existing: enqueued.existing === true },
      ...requestContext(req),
    });
    return NextResponse.json({
      queued: true,
      jobId: enqueued.data._id,
      existing: enqueued.existing === true,
      job: enqueued.data,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'خطا در افزودن به صف' },
      { status: err?.status || 500 },
    );
  }
}
