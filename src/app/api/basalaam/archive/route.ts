import { NextRequest, NextResponse } from 'next/server';

import { connectMongoose } from '@/lib/mongoose';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { archiveBasalamProducts } from '@/services/basalaam/archive';
import {
  enqueueStandaloneJob,
  listStandaloneSyncJobs,
} from '@/services/sync/worker-control-client';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';
export const maxDuration = 120;

function parseProductIds(value: unknown): number[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new Error('productIds باید آرایه باشد');
  const ids = [...new Set(value.map(Number))];
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new Error('شناسهٔ محصول باسلام نامعتبر است');
  }
  return ids;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission(req, 'products:write');
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message);
    throw err;
  }
  const vendorId = req.nextUrl.searchParams.get('vendorId')?.trim();
  if (!vendorId) return jsonError(400, 'vendorId لازم است');
  const jobs = await listStandaloneSyncJobs();
  const job =
    jobs.find(
      (row) =>
        row.type === 'basalaam-bulk-archive' && String(row.payload?.vendorId ?? '') === vendorId,
    ) ?? null;
  return NextResponse.json({ job });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission(req, 'products:write');
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message);
    throw err;
  }

  const body = await req.json().catch(() => ({}));
  const vendorId = typeof body?.vendorId === 'string' ? body.vendorId.trim() : '';
  if (!vendorId) return jsonError(400, 'vendorId لازم است');

  let productIds: number[] | undefined;
  try {
    productIds = parseProductIds(body?.productIds);
  } catch (error) {
    return jsonError(400, error instanceof Error ? error.message : 'شناسهٔ محصول نامعتبر است');
  }

  await connectMongoose();
  if (body?.dryRun === true) {
    try {
      const result = await archiveBasalamProducts(vendorId, productIds, true);
      return NextResponse.json({ dryRun: true, result });
    } catch (error: any) {
      return NextResponse.json(
        { error: error?.message ?? 'خطا در تهیهٔ پیش‌نمایش بایگانی' },
        { status: error?.status === 401 ? 401 : 500 },
      );
    }
  }

  const idsKey = productIds?.length
    ? productIds
        .slice()
        .sort((a, b) => a - b)
        .join(',')
    : 'all';
  try {
    const enqueued = await enqueueStandaloneJob(
      'basalaam-bulk-archive',
      { vendorId, ...(productIds ? { productIds } : {}) },
      `basalaam-bulk-archive:${vendorId}:${idsKey}:${Math.floor(Date.now() / 60_000)}`,
      undefined,
      10,
    );
    logAuditLater({
      action: 'update',
      entity: 'basalaamVariant',
      entityId: vendorId,
      entityLabel: `باسلام ${vendorId}`,
      summary: productIds?.length
        ? 'بایگانی انتخابی محصولات باسلام'
        : 'بایگانی گروهی محصولات باسلام',
      actor: actorFromRequestHeaders(req),
      severity: 'high',
      metadata: {
        vendorId,
        productIds,
        jobId: enqueued.data._id,
        existing: enqueued.existing === true,
      },
      ...requestContext(req),
    });
    return NextResponse.json({ queued: true, jobId: enqueued.data._id, job: enqueued.data });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message ?? 'خطا در افزودن بایگانی به صف' },
      { status: error?.status || 500 },
    );
  }
}
