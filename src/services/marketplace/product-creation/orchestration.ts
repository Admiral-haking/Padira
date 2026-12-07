import {
  buildChildDedupeKey,
  buildProductCreationChildPayload,
  buildProductCreationFingerprint,
  buildProductCreationOperationRequestKey,
  normalizeProductCreationDestinations,
  summarizeProductCreationOutcome,
  type ProductCreationDestination,
  type ProductCreationOperationStatus,
} from './orchestration-contract';
import {
  cancelStandaloneSyncJob,
  enqueueStandaloneJob,
  getStandaloneSyncJob,
  retryStandaloneSyncJob,
  standaloneSyncWorkerEnabled,
  type StandaloneSyncJob,
} from '@/services/sync/worker-control-client';
import {
  getBackgroundRequest,
  recordBackgroundRequest,
  updateBackgroundRequestSnapshot,
} from '@/services/sync/background-request-service';
import { normalizeProductCreationOperationResult } from '@/domain/product-creation/operation';
import { upsertProductCreationOperation } from './operation-repository';

const PARENT_KIND = 'marketplace-product-creation-operation';
const RETRYABLE_CHILD_STATUSES = new Set([
  'failed',
  'partial',
  'pending_reconciliation',
  'timeout_unknown',
]);

type ChildReference = {
  destination: ProductCreationDestination;
  jobId: string;
  status: string;
  error?: string;
};

type ParentResult = {
  operationId: string;
  fingerprint: string;
  children: ChildReference[];
  status: ProductCreationOperationStatus;
  summary: ReturnType<typeof summarizeProductCreationOutcome>;
};

export function canRetryMarketplaceChild(status: string): boolean {
  return RETRYABLE_CHILD_STATUSES.has(status);
}

export function canCancelMarketplaceChild(status: string): boolean {
  return status === 'queued' || status === 'accepted';
}

export function buildRetryPreview(
  children: Array<{
    jobId: string;
    status: string;
    attempts?: number;
    destination: ProductCreationDestination;
    lastError?: string | null;
    result?: Record<string, unknown>;
  }>,
) {
  return children.flatMap((child) => {
    if (!canRetryMarketplaceChild(child.status)) return [];
    const requestId =
      typeof child.result?.requestId === 'string' ? child.result.requestId : undefined;
    const supplierCodes = Array.isArray(child.result?.supplierCodes)
      ? child.result.supplierCodes.map(String)
      : Array.isArray(child.result?.variantResults)
        ? child.result.variantResults.flatMap((row) =>
            isRecord(row) && row.supplier_code ? [String(row.supplier_code)] : [],
          )
        : [];
    return [
      {
        jobId: child.jobId,
        previousStatus: child.status,
        attempts: child.attempts ?? 0,
        reason: child.lastError || 'نتیجه مقصد قطعی نیست',
        ...(requestId ? { requestId } : {}),
        destination: child.destination,
        supplierCodes,
      },
    ];
  });
}

function durationBetween(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const value = Date.parse(end) - Date.parse(start);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function redactCorrelationId(value: string): string {
  const normalized = String(value || 'unknown');
  if (normalized.length <= 12) return `${normalized.slice(0, 4)}…`;
  return `${normalized.slice(0, 6)}…${normalized.slice(-4)}`;
}

export function buildProductCreationMetrics(input: {
  correlationId: string;
  acceptedAt?: string;
  queuedAt?: string;
  startedAt?: string;
  firstResponseAt?: string;
  readbackAt?: string;
  finishedAt?: string;
  attempts?: number;
  httpStatuses?: number[];
}) {
  return {
    redactedCorrelationId: redactCorrelationId(input.correlationId),
    enqueueLagMs: durationBetween(input.acceptedAt, input.queuedAt),
    timeToRunningMs: durationBetween(input.acceptedAt, input.startedAt),
    timeToFirstResponseMs: durationBetween(input.acceptedAt, input.firstResponseAt),
    readbackDurationMs: durationBetween(input.firstResponseAt, input.readbackAt),
    totalDurationMs: durationBetween(input.acceptedAt, input.finishedAt),
    retryCount: Math.max(0, (input.attempts ?? 0) - 1),
    http429Count: (input.httpStatuses ?? []).filter((status) => status === 429).length,
  };
}

export function summarizeProductCreationDurations(values: number[]) {
  const sorted = values
    .filter((value) => Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b);
  if (!sorted.length) return { count: 0, medianMs: 0, p95Ms: 0 };
  const percentile = (rank: number) =>
    sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(rank * sorted.length) - 1))]!;
  return {
    count: sorted.length,
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parentResult(value: unknown): ParentResult | null {
  if (!isRecord(value) || !Array.isArray(value.children)) return null;
  return value as unknown as ParentResult;
}

function childRow(
  reference: ChildReference,
  job: StandaloneSyncJob | null,
): {
  destination: ProductCreationDestination;
  jobId: string;
  status: string;
  attempts?: number;
  progress?: StandaloneSyncJob['progress'];
  result?: Record<string, unknown>;
  lastError?: string | null;
  updatedAt?: string;
} {
  if (!job) {
    return {
      destination: reference.destination,
      jobId: reference.jobId,
      status: 'pending_reconciliation',
      lastError: reference.error ?? 'child_job_unavailable',
    };
  }
  const readbackVerified =
    job.result?.readbackVerified === true ||
    (isRecord(job.result?.readback) && job.result.readback.verified === true);
  const status =
    job.status === 'succeeded' && !readbackVerified ? 'pending_reconciliation' : job.status;
  return {
    destination: reference.destination,
    jobId: job._id,
    status,
    attempts: job.attempts,
    progress: job.progress,
    result: job.result,
    lastError: job.lastError,
    updatedAt: job.updatedAt,
  };
}

function summaryRows(rows: ReturnType<typeof childRow>[]) {
  return rows.map((row) => ({
    status: row.status,
    verified:
      row.result?.readbackVerified === true ||
      (isRecord(row.result?.readback) && row.result.readback.verified === true),
    readback: isRecord(row.result?.readback)
      ? { verified: row.result.readback.verified === true }
      : undefined,
  }));
}

export async function createMarketplaceProductCreationOperation(input: {
  sourceProductId: string;
  payload: Record<string, unknown>;
  destinations: ProductCreationDestination[];
}): Promise<{
  operationId: string;
  status: ProductCreationOperationStatus;
  children: Array<{ destination: ProductCreationDestination; jobId: string; status: string }>;
}> {
  const destinations = normalizeProductCreationDestinations(input.destinations);
  const requestKey = buildProductCreationOperationRequestKey({ ...input, destinations });
  const fingerprint = buildProductCreationFingerprint({ ...input, destinations });
  const recorded = await recordBackgroundRequest({
    requestKey,
    kind: PARENT_KIND,
    payload: {
      sourceProductId: input.sourceProductId,
      payload: input.payload,
      destinations,
      fingerprint,
    },
  });

  if (!recorded.inserted) {
    const existing = await getMarketplaceProductCreationOperation(recorded.id);
    if (!existing) throw new Error('marketplace_product_creation_operation_not_found');
    return {
      operationId: existing.operationId,
      status: existing.status,
      children: existing.destinations as Array<{
        destination: ProductCreationDestination;
        jobId: string;
        status: string;
      }>,
    };
  }

  await upsertProductCreationOperation({
    operationId: recorded.id,
    requestKey,
    sourceProductId: input.sourceProductId,
    status: 'accepted',
  });

  if (!standaloneSyncWorkerEnabled()) {
    const summary = summarizeProductCreationOutcome([]);
    await updateBackgroundRequestSnapshot({
      id: recorded.id,
      status: 'blocked',
      executor: 'blocked',
      result: {
        operationId: recorded.id,
        fingerprint,
        children: [],
        status: 'blocked',
        summary,
        reason: 'worker_unavailable',
      },
      error: 'worker_unavailable',
    });
    await upsertProductCreationOperation({
      operationId: recorded.id,
      requestKey,
      sourceProductId: input.sourceProductId,
      status: 'blocked',
    });
    return { operationId: recorded.id, status: 'blocked', children: [] };
  }

  const children = await Promise.all(
    destinations.map(async (destination): Promise<ChildReference> => {
      try {
        const type =
          destination.platform === 'basalaam'
            ? 'marketplace-product-create-basalaam'
            : 'marketplace-product-create';
        const payload = buildProductCreationChildPayload({
          operationId: recorded.id,
          parentOperationId: recorded.id,
          sourceProductId: input.sourceProductId,
          payload: input.payload,
          destination,
        });
        const dedupeKey = buildChildDedupeKey({ operationFingerprint: fingerprint, destination });
        const enqueued = await enqueueStandaloneJob(type, payload, dedupeKey, undefined, 10);
        return {
          destination,
          jobId: String(enqueued.data._id),
          status: enqueued.data.status,
        };
      } catch (error) {
        return {
          destination,
          jobId: '',
          status: 'blocked',
          error: error instanceof Error ? error.message.slice(0, 240) : 'enqueue_failed',
        };
      }
    }),
  );
  const initialSummary = summarizeProductCreationOutcome(
    children.map((child) => ({ status: child.status })),
  );
  const status: ProductCreationOperationStatus = children.some(
    (child) => child.status === 'blocked',
  )
    ? children.some((child) => child.jobId)
      ? 'partial'
      : 'blocked'
    : 'queued';
  await updateBackgroundRequestSnapshot({
    id: recorded.id,
    status,
    executor: 'sync-worker',
    result: {
      operationId: recorded.id,
      fingerprint,
      children,
      status,
      summary: initialSummary,
    } satisfies ParentResult,
  });
  await upsertProductCreationOperation({
    operationId: recorded.id,
    requestKey,
    sourceProductId: input.sourceProductId,
    status,
  });
  return { operationId: recorded.id, status, children };
}

export async function getMarketplaceProductCreationOperation(id: string): Promise<{
  operationId: string;
  status: ProductCreationOperationStatus;
  destinations: unknown[];
  summary: unknown;
  normalizedOperation: ReturnType<typeof normalizeProductCreationOperationResult>;
  updatedAt: string;
} | null> {
  const row = await getBackgroundRequest(id);
  if (!row || row.kind !== PARENT_KIND) return null;
  const stored = parentResult(row.result);
  if (!stored) {
    const normalizedOperation = normalizeProductCreationOperationResult({
      operationId: String(row._id),
      status: row.status,
      destinations: [],
    });
    await upsertProductCreationOperation({
      operationId: String(row._id),
      requestKey: String(row.requestKey ?? id),
      sourceProductId: isRecord(row.payload) ? String(row.payload.sourceProductId ?? id) : id,
      result: normalizedOperation,
    });
    return {
      operationId: String(row._id),
      status: row.status as ProductCreationOperationStatus,
      destinations: [],
      summary: null,
      normalizedOperation,
      updatedAt: new Date(row.updatedAt).toISOString(),
    };
  }

  const rows = await Promise.all(
    stored.children.map(async (reference) => {
      const job = reference.jobId ? await getStandaloneSyncJob(reference.jobId) : null;
      return childRow(reference, job);
    }),
  );
  const summary = summarizeProductCreationOutcome(summaryRows(rows));
  const status =
    stored.status === 'blocked'
      ? 'blocked'
      : stored.status === 'cancelled' && rows.every((row) => row.status === 'cancelled')
        ? 'cancelled'
        : summary.status;
  if (status !== row.status || stored.summary.status !== status) {
    await updateBackgroundRequestSnapshot({
      id,
      status,
      result: { ...stored, children: rows, status, summary },
      executor: row.executor,
    });
  }
  const normalizedOperation = normalizeProductCreationOperationResult({
    operationId: String(row._id),
    status,
    destinations: rows,
  });
  await upsertProductCreationOperation({
    operationId: String(row._id),
    requestKey: String(row.requestKey ?? id),
    sourceProductId: isRecord(row.payload) ? String(row.payload.sourceProductId ?? id) : id,
    result: normalizedOperation,
  });
  return {
    operationId: String(row._id),
    status,
    destinations: rows,
    summary,
    normalizedOperation,
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

export async function retryMarketplaceProductCreationChildren(input: {
  operationId: string;
  childJobIds: string[];
}): Promise<{ accepted: string[]; rejected: string[] }> {
  const operation = await getMarketplaceProductCreationOperation(input.operationId);
  if (!operation) throw new Error('marketplace_product_creation_operation_not_found');
  const allowed = new Set(
    operation.destinations
      .filter(isRecord)
      .filter((row) => canRetryMarketplaceChild(String(row.status)))
      .map((row) => String(row.jobId)),
  );
  const accepted: string[] = [];
  const rejected: string[] = [];
  const stored = parentResult((await getBackgroundRequest(input.operationId))?.result);
  for (const id of Array.from(new Set(input.childJobIds))) {
    if (!allowed.has(id)) {
      rejected.push(id);
      continue;
    }
    try {
      const result = await retryStandaloneSyncJob(id);
      if (!result.ok) {
        rejected.push(id);
        continue;
      }
      const nextJobId = String(result.data?._id ?? id);
      accepted.push(nextJobId);
      if (stored && nextJobId !== id) {
        stored.children = stored.children.map((child) =>
          child.jobId === id
            ? {
                ...child,
                jobId: nextJobId,
                status: result.data?.status || 'queued',
                error: undefined,
              }
            : child,
        );
      }
    } catch {
      rejected.push(id);
    }
  }
  if (stored && accepted.length)
    await updateBackgroundRequestSnapshot({
      id: input.operationId,
      status: 'queued',
      executor: 'sync-worker',
      result: { ...stored, status: 'queued' },
    });
  return { accepted, rejected };
}

export async function cancelMarketplaceProductCreationOperation(operationId: string) {
  const operation = await getMarketplaceProductCreationOperation(operationId);
  if (!operation) throw new Error('marketplace_product_creation_operation_not_found');
  const cancelled: string[] = [];
  for (const row of operation.destinations) {
    if (!isRecord(row) || !canCancelMarketplaceChild(String(row.status))) continue;
    const result = await cancelStandaloneSyncJob(String(row.jobId));
    if (result.ok) cancelled.push(String(row.jobId));
  }
  const hasActive = operation.destinations.some(
    (row) =>
      isRecord(row) &&
      ['queued', 'accepted', 'running'].includes(String(row.status)) &&
      !cancelled.includes(String(row.jobId)),
  );
  const hasUnresolved = operation.destinations.some(
    (row) => isRecord(row) && canRetryMarketplaceChild(String(row.status)),
  );
  if (!hasActive && !hasUnresolved)
    await updateBackgroundRequestSnapshot({
      id: operationId,
      status: 'cancelled',
      executor: 'sync-worker',
    });
  return { cancelled, skipped: hasActive ? ['running'] : [] };
}
