import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { executeSiteRequest } from '@/services/sync/site-request-executor';
import { standaloneSyncWorkerEnabled } from '@/services/sync/worker-control-client';
import { getStandaloneSyncJob } from '@/services/sync/worker-control-client';
import { axiosRequest } from '@/utils/axios-request';
import {
  resolveTransferTransportStatus,
  summarizeDigikalaTransferResult,
} from '@/services/digikala/transfer-result';
import { buildDigikalaTransferRequestKey } from '@/services/digikala/transfer-request-key';
import {
  buildDigikalaTransferJobPayload,
  resolveDigikalaTransferSiteBaseUrl,
} from '@/services/digikala/transfer-job-payload';
import { normalizeDigikalaTransferVariants } from '@/services/digikala/transfer-payload';
import { resolveDigikalaTransferExecutionMode } from '@/services/digikala/transfer-execution-mode';
import { buildDigikalaTransferJobView } from '@/services/digikala/transfer-job-status';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:write');
  const ids = Array.from(
    new Set(
      req.nextUrl.searchParams
        .get('ids')
        ?.split(',')
        .map((value) => value.trim())
        .filter(Boolean) ?? [],
    ),
  ).slice(0, 100);
  if (!ids.length) return NextResponse.json({ error: 'حداقل یک job id لازم است' }, { status: 400 });

  const jobs = (
    await Promise.all(
      ids.map(async (id) => {
        const job = await getStandaloneSyncJob(id);
        if (!job || job.type !== 'digikala-transfer-chunk') return null;
        const view = buildDigikalaTransferJobView({
          transportStatus: job.status,
          result: job.result,
          lastError: job.lastError,
          expectedCount: Array.isArray(job.payload?.variants) ? job.payload.variants.length : 0,
          progress: job.progress,
        });
        return {
          _id: job._id,
          type: job.type,
          status: view.status,
          executor: job.executor,
          attempts: job.attempts,
          payload: job.payload,
          result: view.result,
          progress: view.progress,
          lastError: job.lastError,
          startedAt: job.startedAt,
          updatedAt: job.updatedAt,
          finishedAt: job.finishedAt,
          transportStatus:
            resolveTransferTransportStatus(job.result?.transportStatus ?? job.lastError, 0) ||
            undefined,
        };
      }),
    )
  ).filter((job): job is NonNullable<typeof job> => Boolean(job));

  return NextResponse.json({ ok: true, jobs });
}

export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');
  const body = await req.json().catch(() => null);
  const targetVendorId = typeof body?.targetVendorId === 'string' ? body.targetVendorId.trim() : '';
  const productId = String(body?.product_id ?? '').trim();
  const variants = Array.isArray(body?.variants)
    ? normalizeDigikalaTransferVariants(body.variants)
    : [];
  const retryNonce =
    typeof body?.retryNonce === 'string' ? body.retryNonce.trim().slice(0, 128) : '';
  const executionMode = resolveDigikalaTransferExecutionMode(
    body?.executionMode ?? req.nextUrl.searchParams.get('execution'),
  );
  if (!targetVendorId || !/^\d+$/.test(productId) || !variants.length) {
    return NextResponse.json(
      { error: 'targetVendorId، product_id و variants لازم است' },
      { status: 400 },
    );
  }
  if (executionMode === 'fast-lane' && !standaloneSyncWorkerEnabled()) {
    return NextResponse.json(
      {
        error: 'انتقال سریع دیجی‌کالا بدون worker اجرا نمی‌شود؛ اتصال worker را فعال کنید.',
        code: 'TRANSFER_WORKER_UNAVAILABLE',
      },
      { status: 503 },
    );
  }
  let execution;
  const siteBaseUrl = resolveDigikalaTransferSiteBaseUrl(
    req.nextUrl.origin,
    process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || '',
  );
  if (!siteBaseUrl) {
    return NextResponse.json(
      {
        ok: false,
        queued: false,
        code: 'TRANSFER_SITE_URL_MISSING',
        error: 'آدرس callback سایت برای انتقال دیجی‌کالا تنظیم نشده است.',
        action: 'configure_site_base_url',
      },
      { status: 503 },
    );
  }
  try {
    execution = await executeSiteRequest({
      requestKey: [
        buildDigikalaTransferRequestKey(targetVendorId, productId, variants),
        retryNonce ? `retry:${retryNonce}` : '',
      ]
        .filter(Boolean)
        .join(':'),
      kind: 'digikala-transfer-chunk',
      // The worker must know which site owns the callback. Prefer the server's
      // canonical URL because reverse proxies can rewrite the request origin.
      payload: buildDigikalaTransferJobPayload({
        siteBaseUrl,
        targetVendorId,
        productId,
        variants,
      }),
      // Queue admission may need to wait for a brief Mongo/worker recovery.
      // This is only the admission request; the marketplace operation remains
      // asynchronous and is still reconciled through the durable job id.
      controlTimeoutMs: 25_000,
      executionMode: executionMode === 'direct' ? 'local' : 'worker',
      run: async () => {
        const response = await axiosRequest(`${siteBaseUrl}/api/digikala/become-seller`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Sync-Worker-Key': String(process.env.SYNC_WORKER_CONTROL_API_KEY ?? ''),
          },
          body: JSON.stringify({ targetVendorId, product_id: productId, step: 'submit', variants }),
          // A chunk can include assignment, propagation, creation and
          // read-back for several variants. Keep the HTTP budget above the
          // worker budget so a slow upstream is reported as pending rather
          // than as a false transfer failure.
          timeoutMs: 540_000,
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          const error = new Error(
            `digikala_transfer_http_${response.status}:${JSON.stringify(result)}`,
          ) as Error & { status?: number; data?: unknown };
          error.status = response.status;
          error.data = result;
          throw error;
        }
        return result;
      },
    });
  } catch (error) {
    const pendingRequestId = String((error as { requestId?: unknown })?.requestId ?? '').trim();
    if ((error as { pendingReconciliation?: unknown })?.pendingReconciliation && pendingRequestId) {
      return NextResponse.json(
        {
          ok: false,
          queued: false,
          executionMode,
          executor: 'site-request',
          code: 'TRANSFER_PENDING_RECONCILIATION',
          error: 'پاسخ دریافت شد اما تأیید مقصد کامل نیست؛ نتیجه نیازمند بررسی مجدد است.',
          job: {
            _id: pendingRequestId,
            status: 'pending_reconciliation',
            payload: buildDigikalaTransferJobPayload({
              siteBaseUrl,
              targetVendorId,
              productId,
              variants,
            }),
            result: {},
          },
        },
        { status: 202 },
      );
    }
    const status = Number((error as { status?: unknown })?.status);
    const upstreamStatus = Number.isInteger(status) && status >= 400 && status < 600 ? status : 502;
    const message = error instanceof Error ? error.message : 'خطا در اجرای انتقال دیجی‌کالا';
    const authFailure = upstreamStatus === 401 || /unauthorized|احراز هویت/i.test(message);
    const queueUnavailable =
      !authFailure &&
      (upstreamStatus === 502 ||
        upstreamStatus === 503 ||
        upstreamStatus === 504 ||
        /timeout|timed out|econnrefused|econnreset|eai_again|fetch failed|network/i.test(message));
    return NextResponse.json(
      {
        ok: false,
        queued: false,
        code: authFailure
          ? 'TRANSFER_AUTH_FAILED'
          : queueUnavailable
            ? 'TRANSFER_QUEUE_UNAVAILABLE'
            : upstreamStatus === 504
              ? 'TRANSFER_UPSTREAM_TIMEOUT'
              : 'TRANSFER_EXECUTION_FAILED',
        error: message.slice(0, 800),
        action: authFailure
          ? 'verify_worker_site_credentials'
          : queueUnavailable
            ? 'retry_queue_connection'
            : upstreamStatus >= 500
              ? 'read_back_before_retry'
              : 'correct_transfer_request',
      },
      { status: queueUnavailable ? 503 : upstreamStatus >= 500 ? 502 : upstreamStatus },
    );
  }

  if (executionMode === 'fast-lane') {
    const status = execution.status ?? 'queued';
    const active = status === 'queued' || status === 'accepted' || status === 'running';
    const payload = buildDigikalaTransferJobPayload({
      siteBaseUrl,
      targetVendorId,
      productId,
      variants,
    });
    return NextResponse.json(
      {
        ok: true,
        queued: active,
        executionMode,
        executor: execution.executor ?? 'sync-worker',
        existing: execution.existing,
        operationId: execution.requestId,
        targetVendorId,
        productId,
        variantCount: variants.length,
        acceptedAt: execution.acceptedAt,
        startedAt: execution.startedAt,
        updatedAt: execution.updatedAt,
        attempts: execution.attempts ?? 0,
        job: {
          _id: execution.requestId,
          status,
          executor: execution.executor ?? 'sync-worker',
          attempts: execution.attempts ?? 0,
          acceptedAt: execution.acceptedAt,
          startedAt: execution.startedAt,
          updatedAt: execution.updatedAt,
          progress: execution.progress,
          payload,
          result: execution.result ?? {},
        },
      },
      { status: 202 },
    );
  }

  const summary = summarizeDigikalaTransferResult(execution.result, variants.length);
  const result = summary.result;
  return NextResponse.json(
    {
      ok: summary.status === 'succeeded',
      queued: false,
      executionMode,
      executor: 'site-request',
      existing: execution.existing,
      ...result,
      job: {
        _id: execution.requestId,
        status: summary.status,
        payload: buildDigikalaTransferJobPayload({
          siteBaseUrl,
          targetVendorId,
          productId,
          variants,
        }),
        result,
      },
    },
    {
      status: summary.status === 'failed' ? 502 : summary.status === 'pending' ? 202 : 200,
    },
  );
}
