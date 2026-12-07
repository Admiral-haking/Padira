import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import {
  getStandaloneSyncJobs,
  enqueueStandaloneSyncJob,
  retryStandaloneSyncJob,
} from '@/services/sync/worker-control-client';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
    return NextResponse.json(await getStandaloneSyncJobs());
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, 'Failed to load sync jobs');
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission(req, 'orders:write');
    const payload = await req.json().catch(() => ({}));
    const jobId = typeof payload?.jobId === 'string' ? payload.jobId.trim() : '';
    if (jobId) {
      const result = await retryStandaloneSyncJob(jobId);
      logAuditLater({
        action: 'other',
        entity: 'syncJob',
        summary: `retry job همگام‌سازی ${jobId}`,
        actor: actorFromUser(actor),
        severity: 'high',
        metadata: { jobId },
        ...requestContext(req),
      });
      return NextResponse.json({ ok: true, results: [result], ...(await getStandaloneSyncJobs()) });
    }
    const results = [await enqueueStandaloneSyncJob('orders-from-services')];
    const data = await getStandaloneSyncJobs();
    logAuditLater({
      action: 'other',
      entity: 'syncJob',
      summary: 'اجرای دستی صف همگام‌سازی',
      actor: actorFromUser(actor),
      severity: 'high',
      metadata: { results, executor: 'site-request' },
      ...requestContext(req),
    });
    return NextResponse.json({ ok: true, results, ...data });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, 'Failed to run sync jobs');
  }
}
