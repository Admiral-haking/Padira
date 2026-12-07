import 'server-only';
import { connectMongoose } from '@/lib/mongoose';
import {
  completeBackgroundRequest,
  getBackgroundRequest,
  recordBackgroundRequest,
} from '@/services/sync/background-request-service';
import { logErrorLater } from '@/observability/error-log';
import { summarizeDigikalaTransferResult } from '@/services/digikala/transfer-result';

type SiteRequestRuntime = typeof globalThis & {
  __siteRequestInFlight?: Map<string, string>;
};

const runtime = globalThis as SiteRequestRuntime;
const inFlight = (runtime.__siteRequestInFlight ??= new Map());

// These jobs have a durable queue handler in sync-worker. Keeping the allowlist
// here prevents legacy API/cron routes that still call executeSiteRequest from
// accidentally executing the same sync in the Next.js process.
const WORKER_OWNED_KINDS = new Set([
  'orders-from-services',
  'stock-from-services',
  'stock-to-services',
  'tapin-status-sync',
  'inventory-risk-sweep',
  'abandoned-checkout-sweep',
  'invoice-maintenance',
  'holoo-invoice-bulk',
  'holoo-document-sync',
  'holoo-product-batch',
  'accounting-invoice-sync',
  'seo-light',
  'seo-heavy',
  'sms-campaigns',
  'marketplace-product-create',
  'digikala-transfer-chunk',
  'basalaam-bulk-republish',
  'basalaam-bulk-archive',
  'bulk-variant-edit',
]);

export type SiteRequestDisplayStatus =
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'partial'
  | 'pending_reconciliation'
  | 'timeout_unknown'
  | 'failed';

export type SiteRequestExecutionMode = 'local' | 'worker';

const READBACK_KINDS = new Set(['marketplace-product-create', 'digikala-transfer-chunk']);
const RESULT_SUMMARY_KINDS = new Set(['basalaam-bulk-republish', 'basalaam-bulk-archive']);

export function getSiteRequestFailureStatus(
  kind: string,
  error: unknown,
): 'pending_reconciliation' | 'failed' {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const timedOut = /timeout|timed out|aborted|abort|econnreset|socket hang up/i.test(message);
  return READBACK_KINDS.has(kind) && timedOut ? 'pending_reconciliation' : 'failed';
}

export function getSiteRequestDisplayStatus(
  kind: string,
  result: unknown,
): SiteRequestDisplayStatus {
  if (!result || typeof result !== 'object') return 'queued';
  const value = result as Record<string, unknown>;
  const explicit = String(value.businessStatus ?? value.status ?? '').toLowerCase();
  if (explicit === 'failed' || explicit === 'error') return 'failed';
  if (explicit === 'partial') return 'partial';
  if (explicit === 'timeout_unknown') return 'timeout_unknown';
  if (explicit === 'pending' || explicit === 'pending_reconciliation')
    return 'pending_reconciliation';
  if (explicit === 'running') return 'running';
  if (explicit === 'queued' || explicit === 'accepted') return 'queued';
  if (RESULT_SUMMARY_KINDS.has(kind)) {
    const errors = Array.isArray(value.errors) ? value.errors : [];
    if (
      errors.some((error) => {
        const detail =
          error && typeof error === 'object'
            ? `${String((error as Record<string, unknown>).reason ?? '')} ${String((error as Record<string, unknown>).error ?? '')}`
            : String(error);
        return /read.?back|reconciliation|timeout/i.test(detail);
      })
    ) {
      return 'pending_reconciliation';
    }
    if (errors.length === 0) return 'succeeded';
    const confirmed = Number(value.archived ?? value.republished ?? 0);
    return confirmed > 0 ? 'partial' : 'failed';
  }
  if (READBACK_KINDS.has(kind) && Array.isArray(value.variantResults)) {
    const status = summarizeDigikalaTransferResult(value, value.variantResults.length).status;
    return status === 'pending' ? 'pending_reconciliation' : status;
  }
  if (READBACK_KINDS.has(kind)) return 'pending_reconciliation';
  return 'succeeded';
}

function getSiteRequestCompletionStatus(
  kind: string,
  result: unknown,
): Exclude<SiteRequestDisplayStatus, 'queued' | 'running'> {
  const status = getSiteRequestDisplayStatus(kind, result);
  if (
    status === 'failed' ||
    status === 'partial' ||
    status === 'pending_reconciliation' ||
    status === 'timeout_unknown'
  )
    return status;
  if (READBACK_KINDS.has(kind) && status !== 'succeeded') return 'pending_reconciliation';
  return 'succeeded';
}

export async function executeSiteRequest<T>(input: {
  requestKey: string;
  kind: string;
  payload: Record<string, unknown>;
  run: () => Promise<T>;
  controlTimeoutMs?: number;
  executionMode?: SiteRequestExecutionMode;
}): Promise<{
  existing: boolean;
  requestId: string;
  result?: T;
  status?: string;
  executor?: string;
  progress?: {
    total: number;
    completed: number;
    succeeded: number;
    failed: number;
    updatedAt?: string;
  };
  acceptedAt?: string;
  startedAt?: string;
  updatedAt?: string;
  attempts?: number;
}> {
  if (
    input.executionMode !== 'local' &&
    process.env.STANDALONE_SYNC_WORKER_ENABLED === 'true' &&
    WORKER_OWNED_KINDS.has(input.kind)
  ) {
    const { enqueueStandaloneJob } = await import('@/services/sync/worker-control-client');
    const queued = await enqueueStandaloneJob(
      input.kind,
      input.payload,
      input.requestKey,
      undefined,
      undefined,
      input.controlTimeoutMs,
    );
    return {
      existing: Boolean(queued.existing),
      requestId: queued.data._id,
      result: queued.data.result as T | undefined,
      status: queued.data.status,
      executor: queued.data.executor ?? 'sync-worker',
      progress: queued.data.progress,
      acceptedAt: queued.data.createdAt,
      startedAt: queued.data.startedAt,
      updatedAt: queued.data.updatedAt,
      attempts: queued.data.attempts,
    };
  }

  // Deduplicate the exact scheduled/request key only. Different batches of
  // the same kind must be allowed to run concurrently; platform adapters
  // apply their own vendor-level rate limits below that boundary.
  const runningRequestId = inFlight.get(input.requestKey);
  if (runningRequestId) {
    return { existing: true, requestId: runningRequestId };
  }

  await connectMongoose();
  const accepted = await recordBackgroundRequest({
    requestKey: input.requestKey,
    kind: input.kind,
    payload: input.payload,
  });

  if (!accepted.inserted) {
    const existing = await getBackgroundRequest(accepted.id);
    return { existing: true, requestId: accepted.id, result: existing?.result as T | undefined };
  }

  inFlight.set(input.requestKey, accepted.id);
  try {
    const result = await input.run();
    await completeBackgroundRequest({
      requestKey: input.requestKey,
      status: getSiteRequestCompletionStatus(input.kind, result),
      executor: 'site-request',
      result,
    });
    return { existing: false, requestId: accepted.id, result };
  } catch (error) {
    const failureStatus = getSiteRequestFailureStatus(input.kind, error);
    await completeBackgroundRequest({
      requestKey: input.requestKey,
      status: failureStatus,
      executor: 'site-request',
      error: error instanceof Error ? error.message : String(error),
    }).catch((persistError) => {
      const message =
        persistError instanceof Error ? persistError.message.slice(0, 300) : String(persistError);
      console.error('[site-request] failed to persist failed request state', {
        requestId: accepted.id,
        requestKey: input.requestKey,
        kind: input.kind,
        error: message,
      });
      logErrorLater({
        level: 'error',
        category: 'sync',
        source: 'sync.site-request.persistence',
        message: 'background_request_failure_state_persist_failed',
        error: persistError,
        metadata: {
          requestId: accepted.id,
          requestKey: input.requestKey,
          kind: input.kind,
        },
      });
    });
    if (failureStatus === 'pending_reconciliation') {
      const pendingError = error instanceof Error ? error : new Error(String(error));
      Object.assign(pendingError, {
        requestId: accepted.id,
        pendingReconciliation: true,
      });
      throw pendingError;
    }
    throw error;
  } finally {
    if (inFlight.get(input.requestKey) === accepted.id) inFlight.delete(input.requestKey);
  }
}
