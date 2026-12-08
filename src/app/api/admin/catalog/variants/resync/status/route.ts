import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { getBackgroundRequest } from '@/services/sync/background-request-service';
import { getStandaloneSyncJob } from '@/services/sync/worker-control-client';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED, padiraCatalogSyncMessage } from '@/config/padira';

export const runtime = 'nodejs';

const MAX_JOB_IDS = 100;

function normalizeJob(job: any) {
  if (!job) return null;
  return {
    jobId: String(job._id),
    status: job.status ?? 'unknown',
    executor: job.executor ?? 'unknown',
    attempts: Number(job.attempts ?? 0),
    progress: job.progress,
    acceptedAt: job.acceptedAt,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
    completedAt: job.completedAt ?? job.finishedAt,
    lastError: job.lastError ?? null,
    result: job.result ?? null,
    variantId: job.payload?.variantId ? String(job.payload.variantId) : undefined,
  };
}

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:write');
  if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
    return NextResponse.json({ error: padiraCatalogSyncMessage() }, { status: 409 });
  }
  const ids = Array.from(
    new Set(
      (req.nextUrl.searchParams.get('jobIds') ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ).slice(0, MAX_JOB_IDS);

  const jobs = await Promise.all(
    ids.map(async (id) => {
      const background = await getBackgroundRequest(id);
      if (background) return normalizeJob(background);
      return normalizeJob(await getStandaloneSyncJob(id));
    }),
  );

  return NextResponse.json({
    ok: true,
    jobs: jobs.filter(Boolean),
    missing: ids.filter((_, i) => !jobs[i]),
  });
}
