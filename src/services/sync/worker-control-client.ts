import 'server-only';
import { isPadiraSystemDisabled } from '@/config/padira';
import { axiosRequest } from '@/utils/axios-request';
import {
  executeSiteRequest,
  getSiteRequestDisplayStatus,
} from '@/services/sync/site-request-executor';
import {
  cancelBackgroundRequest,
  getBackgroundRequest,
  listBackgroundRequests,
} from '@/services/sync/background-request-service';

export function standaloneSyncWorkerEnabled(): boolean {
  return !isPadiraSystemDisabled('worker') && process.env.STANDALONE_SYNC_WORKER_ENABLED === 'true';
}

const DEFAULT_URL = 'http://127.0.0.1:3010';

export function resolveSyncWorkerControlUrl(value = process.env.SYNC_WORKER_CONTROL_URL): string {
  const candidate = value?.trim();
  if (!candidate) return DEFAULT_URL;
  try {
    const url = new URL(candidate);
    if (!['http:', 'https:'].includes(url.protocol)) return DEFAULT_URL;
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.port === '301')
      return DEFAULT_URL;
    return url.toString().replace(/\/$/, '');
  } catch {
    return DEFAULT_URL;
  }
}

async function callSyncWorker<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 5_000,
): Promise<T> {
  const apiKey = process.env.SYNC_WORKER_CONTROL_API_KEY?.trim();
  if (!apiKey) throw new Error('sync_worker_control_api_key_missing');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await axiosRequest(`${resolveSyncWorkerControlUrl()}${path}`, {
      ...init,
      cache: 'no-store',
      signal: controller.signal,
      headers: { 'X-API-Key': apiKey, 'Content-Type': 'application/json', ...init.headers },
    });
    const rawBody = await response.json().catch(() => ({}));
    const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as T & {
      error?: string;
      requestId?: string;
      issues?: Array<{ code?: string; path?: unknown[]; message?: string }>;
    };
    if (!response.ok) {
      const details = Array.isArray(body.issues)
        ? body.issues
            .slice(0, 5)
            .map(
              (issue) =>
                `${String(issue.path?.join('.') || 'request')}: ${issue.message || issue.code || 'invalid'}`,
            )
            .join('; ')
        : '';
      throw new Error(
        [body.error || `sync_worker_http_${response.status}`, details].filter(Boolean).join(': '),
      );
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function getStandaloneSyncJobs() {
  if (isPadiraSystemDisabled('worker')) return { data: [] };
  if (standaloneSyncWorkerEnabled()) return callSyncWorker<{ data: unknown[] }>('/v1/jobs');
  return { data: await listBackgroundRequests({ limit: 200 }) };
}

export type StandaloneSyncJob = {
  _id: string;
  type: string;
  status: string;
  payload?: Record<string, unknown>;
  result?: Record<string, unknown>;
  lastError?: string | null;
  progress?: {
    total: number;
    completed: number;
    succeeded: number;
    failed: number;
    updatedAt?: string;
  };
  startedAt?: string;
  createdAt?: string;
  finishedAt?: string;
  attempts?: number;
  updatedAt?: string;
  executor?: string;
};

const LEGACY_DIGIKALA_ACTIVE_STALE_MS = 10 * 60 * 1_000;

function legacyBackgroundRequestToStandaloneJob(
  row: Awaited<ReturnType<typeof getBackgroundRequest>>,
): StandaloneSyncJob | null {
  if (!row) return null;
  const status = String(row.status ?? '').toLowerCase();
  const active = status === 'accepted' || status === 'queued' || status === 'running';
  const updatedAt = row.updatedAt?.toISOString?.() ?? undefined;
  const stale =
    active &&
    row.kind === 'digikala-transfer-chunk' &&
    updatedAt &&
    Date.now() - new Date(updatedAt).getTime() > LEGACY_DIGIKALA_ACTIVE_STALE_MS;
  const aborted =
    row.kind === 'digikala-transfer-chunk' &&
    /job_aborted|aborted|timeout|timed out/i.test(String(row.lastError ?? ''));
  const normalizedStatus =
    row.kind === 'digikala-transfer-chunk' && (stale || aborted)
      ? 'pending_reconciliation'
      : status === 'accepted'
        ? 'queued'
        : status === 'blocked'
          ? 'failed'
          : status;
  return {
    _id: String(row._id),
    type: row.kind,
    status: normalizedStatus as StandaloneSyncJob['status'],
    executor: row.executor,
    attempts: row.attempts,
    payload: row.payload,
    result: row.result as Record<string, unknown> | undefined,
    lastError: stale && !row.lastError ? 'legacy_transfer_job_stale' : row.lastError,
    progress: undefined,
    startedAt: undefined,
    updatedAt,
    finishedAt: row.completedAt?.toISOString?.(),
  };
}

export async function listStandaloneSyncJobs(): Promise<StandaloneSyncJob[]> {
  if (isPadiraSystemDisabled('worker')) return [];
  if (standaloneSyncWorkerEnabled())
    return (await callSyncWorker<{ data: StandaloneSyncJob[] }>('/v1/jobs')).data;
  return (await listBackgroundRequests({ limit: 200 })).map((row) => ({
    _id: String(row._id),
    type: row.kind,
    status: row.status,
    payload: row.payload,
    result: row.result as Record<string, unknown> | undefined,
    lastError: row.lastError,
  }));
}

export async function enqueueStandaloneJob(
  type: string,
  payload: Record<string, unknown>,
  dedupeKey: string,
  runAfter?: Date,
  priority?: number,
  controlTimeoutMs = 5_000,
) {
  if (isPadiraSystemDisabled('worker')) {
    throw new Error('padira_integration_disabled:worker');
  }

  if (standaloneSyncWorkerEnabled()) {
    return callSyncWorker<{ data: StandaloneSyncJob; existing?: boolean }>(
      '/v1/jobs',
      {
        method: 'POST',
        body: JSON.stringify({
          type,
          payload,
          dedupeKey,
          ...(runAfter ? { runAfter: runAfter.toISOString() } : {}),
          ...(priority !== undefined ? { priority } : {}),
        }),
      },
      controlTimeoutMs,
    );
  }
  void runAfter;
  void priority;
  const execution = await executeSiteRequest({
    requestKey: dedupeKey,
    kind: type,
    payload,
    run: async () => {
      switch (type) {
        case 'orders-from-services': {
          const { syncServicesOrders } = await import('@/sync');
          return syncServicesOrders();
        }
        case 'stock-from-services': {
          const { syncServicesVariants } = await import('@/sync');
          await syncServicesVariants();
          return { ok: true };
        }
        case 'stock-to-services': {
          if (payload.variantId) {
            const { syncVariantStockById } = await import('@/services/sync/service-stock');
            return syncVariantStockById(String(payload.variantId), {
              force: payload.force === true,
              allowSnapp:
                payload.source === 'manual-variant-resync' && payload.manualSnapp === true,
            });
          }
          const { syncInventoryBackToServices } = await import('@/sync');
          return syncInventoryBackToServices();
        }
        case 'basalaam-bulk-republish': {
          const { bslBulkRepublishAndSyncPrice } =
            await import('@/services/basalaam/bulkRepublish');
          return bslBulkRepublishAndSyncPrice(String(payload.vendorId ?? ''), false);
        }
        case 'basalaam-bulk-archive': {
          const { archiveBasalamProducts } = await import('@/services/basalaam/archive');
          const productIds = Array.isArray(payload.productIds)
            ? payload.productIds.map(Number).filter((id) => Number.isInteger(id) && id > 0)
            : undefined;
          return archiveBasalamProducts(String(payload.vendorId ?? ''), productIds, false);
        }
        case 'holoo-document-sync': {
          const holoo = await import('@/services/holoo/sync-invoice');
          const kind = String(payload.kind ?? 'invoice');
          const id = String(payload.id ?? '');
          if (kind === 'invoice') return holoo.syncInvoiceToHoloo(id);
          if (kind === 'return') return holoo.syncReturnToHoloo(id);
          if (kind === 'tracker') return holoo.syncTrackerToHoloo(id);
          if (kind === 'tracker-return') return holoo.syncTrackerReturnToHoloo(id);
          throw new Error(`holoo_document_kind_invalid:${kind}`);
        }
        case 'accounting-invoice-sync': {
          const holoo = await import('@/services/holoo/sync-invoice');
          const kind = String(payload.kind ?? 'post');
          const id = String(payload.id ?? '');
          return kind === 'reverse' ? holoo.syncReturnToHoloo(id) : holoo.syncInvoiceToHoloo(id);
        }
        case 'holoo-invoice-bulk': {
          const { runSiteHolooInvoiceBulk } = await import('@/services/holoo/bulk-sync');
          return runSiteHolooInvoiceBulk(payload);
        }
        default:
          throw new Error(`site_request_handler_not_migrated:${type}`);
      }
    },
  });
  const row: StandaloneSyncJob = {
    _id: execution.requestId,
    type,
    status:
      execution.result === undefined
        ? 'accepted'
        : getSiteRequestDisplayStatus(type, execution.result),
    payload,
    result: execution.result as Record<string, unknown> | undefined,
  };
  return { data: row, existing: execution.existing };
}

export async function getStandaloneSyncJob(id: string) {
  if (standaloneSyncWorkerEnabled()) {
    try {
      return (
        await callSyncWorker<{ data: StandaloneSyncJob }>(`/v1/jobs/${encodeURIComponent(id)}`)
      ).data;
    } catch (error) {
      if (error instanceof Error && error.message === 'job_not_found') {
        // Deployments can switch from the in-process queue to sync-worker while
        // an older transfer still points at a BackgroundRequest id. Keep that
        // durable history visible instead of turning it into a missing job.
        return legacyBackgroundRequestToStandaloneJob(await getBackgroundRequest(id));
      }
      throw error;
    }
  }
  return legacyBackgroundRequestToStandaloneJob(await getBackgroundRequest(id));
}

export async function cancelStandaloneSyncJob(id: string) {
  if (isPadiraSystemDisabled('worker')) return { ok: false };
  if (standaloneSyncWorkerEnabled())
    return callSyncWorker<{ ok: boolean }>(`/v1/jobs/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    });
  const result = await cancelBackgroundRequest(id);
  return { ok: result.modifiedCount === 1 };
}

export async function prioritizeStandaloneSyncJob(id: string) {
  if (isPadiraSystemDisabled('worker')) return { ok: false, priority: 0 };
  if (!standaloneSyncWorkerEnabled()) return { ok: false, priority: 0 };
  return callSyncWorker<{ ok: boolean; priority: number }>(
    `/v1/jobs/${encodeURIComponent(id)}/prioritize`,
    { method: 'POST' },
  );
}

export async function reportStandaloneJobProgress(input: {
  jobId: string;
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
}): Promise<boolean> {
  if (isPadiraSystemDisabled('worker')) return false;
  if (!standaloneSyncWorkerEnabled()) return false;
  try {
    const result = await callSyncWorker<{ ok: boolean }>(
      `/v1/jobs/${encodeURIComponent(input.jobId)}/progress`,
      {
        method: 'POST',
        body: JSON.stringify({
          total: input.total,
          completed: input.completed,
          succeeded: input.succeeded,
          failed: input.failed,
        }),
      },
      1_000,
    );
    return result.ok === true;
  } catch {
    // Progress is observability only; a worker control outage must not change
    // the provider mutation or its read-back outcome.
    return false;
  }
}

export async function retryStandaloneSyncJob(id: string) {
  if (isPadiraSystemDisabled('worker')) {
    throw new Error('padira_integration_disabled:worker');
  }
  if (standaloneSyncWorkerEnabled())
    return callSyncWorker<{ ok: boolean; previousJobId?: string; data?: StandaloneSyncJob }>(
      `/v1/jobs/${encodeURIComponent(id)}/retry`,
      {
        method: 'POST',
      },
    );
  const row = await getBackgroundRequest(id);
  if (!row) throw new Error('job_not_found');
  const retried = await enqueueStandaloneJob(
    row.kind,
    (row.payload ?? {}) as Record<string, unknown>,
    `${row.requestKey}:retry:${Date.now()}`,
  );
  return { ok: true, data: retried.data };
}

export async function resumeStandaloneSyncWorker() {
  if (isPadiraSystemDisabled('worker')) {
    return { ok: false, paused: true, executor: 'padira-disabled' };
  }
  if (standaloneSyncWorkerEnabled())
    return callSyncWorker<{ ok: boolean; paused: boolean }>('/v1/control/resume', {
      method: 'POST',
    });
  return { ok: true, paused: false, executor: 'site-request' };
}

export async function enqueueStandaloneSyncJob(
  type: 'orders-from-services' | 'stock-from-services' | 'stock-to-services',
) {
  const dedupeKey = `manual:${type}:${Math.floor(Date.now() / 60_000)}`;
  return enqueueStandaloneJob(type, {}, dedupeKey);
}
