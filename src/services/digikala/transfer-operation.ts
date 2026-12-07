import {
  buildDigikalaTransferOperationFingerprint,
  buildDigikalaTransferOperationRequestKey,
  digikalaTransferStageForStatus,
  digikalaTransferVariantKey,
  safeToRetryDigikalaTransfer,
  validateDigikalaTransferPreflight,
  type DigikalaTransferOperationStatus,
  type DigikalaTransferOperationVariant,
  type DigikalaTransferPreflight,
  type DigikalaTransferPreflightIssue,
} from './transfer-operation-contract';
import { buildDigikalaTransferJobPayload } from './transfer-job-payload';
import { buildDigikalaTransferJobView } from './transfer-job-status';
import {
  getBackgroundRequest,
  recordBackgroundRequest,
  updateBackgroundRequestSnapshot,
} from '@/services/sync/background-request-service';
import {
  enqueueStandaloneJob,
  getStandaloneSyncJob,
  prioritizeStandaloneSyncJob,
  standaloneSyncWorkerEnabled,
  type StandaloneSyncJob,
} from '@/services/sync/worker-control-client';

const PARENT_KIND = 'digikala-transfer-operation';
const CHUNK_SIZE = 2;

type ChildReference = {
  jobId: string;
  chunkIndex: number;
  variantKeys: string[];
  status: string;
  error?: string;
};

type StoredOperationResult = {
  operationId: string;
  fingerprint: string;
  sourceVendorId?: string;
  targetVendorId: string;
  productId: string;
  status: DigikalaTransferOperationStatus;
  stage: string;
  preflight: DigikalaTransferPreflight;
  issues: DigikalaTransferPreflightIssue[];
  children: ChildReference[];
  enqueueComplete?: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function storedResult(value: unknown): StoredOperationResult | null {
  if (!isRecord(value) || !Array.isArray(value.children)) return null;
  return value as unknown as StoredOperationResult;
}

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size)
    result.push(values.slice(index, index + size));
  return result;
}

export function operationStatus(rows: Array<{ status: string }>): DigikalaTransferOperationStatus {
  if (!rows.length) return 'blocked';
  const statuses = rows.map((row) => row.status);
  if (statuses.every((status) => status === 'succeeded')) return 'succeeded';
  // A terminal failure or an uncertain read-back must remain visible even when
  // another chunk is still running. Reporting `running` first made the UI hide
  // deterministic failures behind a pending child.
  const hasFailure = statuses.some((status) => ['failed', 'cancelled', 'blocked'].includes(status));
  const hasPending = statuses.some((status) =>
    ['pending_reconciliation', 'timeout_unknown'].includes(status),
  );
  const hasPartial = statuses.some((status) => status === 'partial');
  if (statuses.some((status) => ['queued', 'accepted', 'running'].includes(status)))
    return hasFailure || hasPending || hasPartial
      ? 'partial'
      : statuses.some((status) => status === 'running')
        ? 'running'
        : 'queued';
  if (hasPending && hasFailure) return 'partial';
  if (hasPending) return 'pending_reconciliation';
  if (statuses.every((status) => ['failed', 'cancelled', 'blocked'].includes(status)))
    return 'failed';
  return 'partial';
}

function persistedStatus(status: DigikalaTransferOperationStatus) {
  if (status === 'draft' || status === 'needs_input' || status === 'ready')
    return 'blocked' as const;
  return status;
}

function resultRows(job: StandaloneSyncJob | null, reference: ChildReference) {
  if (!job) {
    const safeToRetry = reference.status === 'blocked';
    return {
      ...reference,
      status: 'pending_reconciliation',
      stage: 'reading_back',
      lastError: reference.error ?? 'child_job_unavailable',
      result: {
        variantResults: reference.variantKeys.map((supplier_code) => ({
          supplier_code,
          created: 'validation_failed',
          sent: false,
          safeToRetry,
          error: reference.error ?? 'child_job_unavailable',
        })),
      },
      safeToRetry,
    };
  }
  const view = buildDigikalaTransferJobView({
    transportStatus: job.status,
    result: job.result,
    lastError: job.lastError,
    expectedCount: reference.variantKeys.length,
    progress: job.progress,
  });
  const variantResults = Array.isArray(view.result?.variantResults)
    ? view.result.variantResults
    : [];
  const variantsWithRetryState = variantResults.map((value) => {
    const row = isRecord(value) ? value : {};
    return {
      ...row,
      safeToRetry: safeToRetryDigikalaTransfer({
        status: view.status,
        created: row.created,
        sent: row.sent,
        readback: row.readback,
      }),
    };
  });
  return {
    ...reference,
    jobId: job._id,
    status: view.status,
    stage: digikalaTransferStageForStatus(view.status),
    attempts: job.attempts ?? 0,
    progress: view.progress,
    result: { ...(view.result ?? {}), variantResults: variantsWithRetryState },
    lastError: job.lastError,
    updatedAt: job.updatedAt,
    safeToRetry:
      variantsWithRetryState.length > 0
        ? variantsWithRetryState.every((value) => value.safeToRetry)
        : safeToRetryDigikalaTransfer({ status: view.status }),
  };
}

export async function createDigikalaTransferOperation(input: {
  siteBaseUrl: string;
  sourceVendorId?: string;
  targetVendorId: string;
  productId: string;
  variants: DigikalaTransferOperationVariant[];
  packageDimensions?: Record<string, unknown>;
  sourceSnapshotId?: string;
  sourceFingerprint?: string;
  preflight: DigikalaTransferPreflight;
  priority?: number;
  retryOf?: string;
  requestedBy?: string;
}) {
  const requestKey = buildDigikalaTransferOperationRequestKey(input);
  const fingerprint = buildDigikalaTransferOperationFingerprint(input);
  const issues = validateDigikalaTransferPreflight({
    preflight: input.preflight,
    variants: input.variants,
  });
  const recorded = await recordBackgroundRequest({
    requestKey,
    kind: PARENT_KIND,
    payload: {
      sourceVendorId: input.sourceVendorId,
      targetVendorId: input.targetVendorId,
      productId: input.productId,
      variants: input.variants,
      ...(input.packageDimensions ? { packageDimensions: input.packageDimensions } : {}),
      ...(input.sourceSnapshotId ? { sourceSnapshotId: input.sourceSnapshotId } : {}),
      ...(input.sourceFingerprint ? { sourceFingerprint: input.sourceFingerprint } : {}),
      preflight: input.preflight,
      fingerprint,
      retryOf: input.retryOf,
      requestedBy: input.requestedBy,
    },
  });
  const recordedRow = recorded.inserted ? null : await getBackgroundRequest(recorded.id);
  const recoverable = storedResult(recordedRow?.result);
  if (!recorded.inserted && recoverable && recoverable.enqueueComplete !== false) {
    const existing = await getDigikalaTransferOperation(recorded.id);
    if (!existing) throw new Error('digikala_transfer_operation_not_found');
    return { ...existing, existing: true };
  }

  const base: StoredOperationResult = recoverable ?? {
    operationId: recorded.id,
    fingerprint,
    sourceVendorId: input.sourceVendorId,
    targetVendorId: input.targetVendorId,
    productId: input.productId,
    status: issues.length ? 'needs_input' : 'ready',
    stage: issues.length ? 'waiting_for_input' : 'waiting_for_worker',
    preflight: input.preflight,
    issues,
    children: [],
    enqueueComplete: false,
  };
  if (issues.length || !standaloneSyncWorkerEnabled()) {
    const blocked = {
      ...(issues.length ? base : { ...base, status: 'blocked' as const }),
      enqueueComplete: true,
    };
    await updateBackgroundRequestSnapshot({
      id: recorded.id,
      status: 'blocked',
      executor: issues.length ? 'preflight' : 'blocked',
      result: blocked,
      error: issues.length ? 'preflight_incomplete' : 'worker_unavailable',
    });
    return { ...blocked, existing: false };
  }

  await updateBackgroundRequestSnapshot({
    id: recorded.id,
    status: 'accepted',
    executor: 'enqueue',
    result: base,
  });
  const children: ChildReference[] = [...base.children];
  for (const [chunkIndex, variants] of chunks(input.variants, CHUNK_SIZE).entries()) {
    if (children.some((child) => child.chunkIndex === chunkIndex)) continue;
    const variantKeys = variants.map(digikalaTransferVariantKey);
    try {
      const enqueued = await enqueueStandaloneJob(
        'digikala-transfer-chunk',
        {
          ...buildDigikalaTransferJobPayload({
            siteBaseUrl: input.siteBaseUrl,
            targetVendorId: input.targetVendorId,
            productId: input.productId,
            variants,
            packageDimensions: input.packageDimensions,
          }),
          operationId: recorded.id,
          parentOperationId: recorded.id,
          sourceVendorId: input.sourceVendorId,
          sourceSnapshotId: input.sourceSnapshotId,
          sourceFingerprint: input.sourceFingerprint,
          chunkIndex,
        },
        `digikala-transfer-operation:${recorded.id}:chunk:${chunkIndex}`,
        undefined,
        input.priority,
        25_000,
      );
      children.push({
        jobId: String(enqueued.data._id),
        chunkIndex,
        variantKeys,
        status: enqueued.data.status,
      });
    } catch (error) {
      children.push({
        jobId: '',
        chunkIndex,
        variantKeys,
        status: 'blocked',
        error: error instanceof Error ? error.message.slice(0, 240) : 'enqueue_failed',
      });
    }
    await updateBackgroundRequestSnapshot({
      id: recorded.id,
      status: 'accepted',
      executor: 'enqueue',
      result: { ...base, children },
    });
  }
  const status = operationStatus(children);
  const result: StoredOperationResult = {
    ...base,
    status,
    stage: digikalaTransferStageForStatus(status),
    children,
    enqueueComplete: true,
  };
  await updateBackgroundRequestSnapshot({
    id: recorded.id,
    status: status === 'failed' ? 'failed' : status === 'blocked' ? 'blocked' : 'queued',
    executor: 'sync-worker',
    result,
    error: children.some((child) => child.error) ? 'child_enqueue_failed' : null,
  });
  return { ...result, existing: false };
}

export async function retryDigikalaTransferOperation(input: {
  id: string;
  siteBaseUrl: string;
  variantKeys?: string[];
  preflight: DigikalaTransferPreflight;
  requestedBy?: string;
}) {
  const previous = await getDigikalaTransferOperation(input.id);
  const row = await getBackgroundRequest(input.id);
  if (!previous || !row || row.kind !== PARENT_KIND)
    throw new Error('digikala_transfer_operation_not_found');
  const payload = isRecord(row.payload) ? row.payload : {};
  const allVariants = Array.isArray(payload.variants)
    ? (payload.variants as DigikalaTransferOperationVariant[])
    : [];
  const requested = new Set(
    (input.variantKeys ?? []).map((value) => String(value).trim()).filter(Boolean),
  );
  const variants = requested.size
    ? allVariants.filter((variant, index) =>
        requested.has(digikalaTransferVariantKey(variant, index)),
      )
    : allVariants;
  if (!variants.length || (requested.size && variants.length !== requested.size))
    throw new Error('digikala_transfer_retry_variants_invalid');
  const childRows = previous.children as Array<Record<string, unknown>>;
  for (const variant of variants) {
    const key = digikalaTransferVariantKey(variant);
    const child = childRows.find(
      (candidate) =>
        Array.isArray(candidate.variantKeys) && candidate.variantKeys.map(String).includes(key),
    );
    const result = child && isRecord(child.result) ? child.result : {};
    const rows = Array.isArray(result.variantResults) ? result.variantResults : [];
    const variantState = rows.find((candidate) => {
      const candidateRow = isRecord(candidate) ? candidate : {};
      return digikalaTransferVariantKey(candidateRow) === key;
    });
    if (!child || !isRecord(variantState) || variantState.safeToRetry !== true)
      throw new Error('digikala_transfer_retry_not_safe');
  }
  return createDigikalaTransferOperation({
    siteBaseUrl: input.siteBaseUrl,
    sourceVendorId: String(payload.sourceVendorId ?? '') || undefined,
    targetVendorId: String(payload.targetVendorId ?? ''),
    productId: String(payload.productId ?? ''),
    variants,
    packageDimensions: isRecord(payload.packageDimensions) ? payload.packageDimensions : undefined,
    sourceSnapshotId:
      typeof payload.sourceSnapshotId === 'string' ? payload.sourceSnapshotId : undefined,
    sourceFingerprint:
      typeof payload.sourceFingerprint === 'string' ? payload.sourceFingerprint : undefined,
    preflight: input.preflight,
    priority: 0,
    retryOf: input.id,
    requestedBy: input.requestedBy,
  });
}

export async function getDigikalaTransferOperation(id: string) {
  const row = await getBackgroundRequest(id);
  if (!row || row.kind !== PARENT_KIND) return null;
  const stored = storedResult(row.result);
  if (!stored) return null;
  if (stored.enqueueComplete === false)
    return { ...stored, updatedAt: new Date(row.updatedAt).toISOString() };
  if (stored.status === 'needs_input' || stored.status === 'blocked')
    return { ...stored, updatedAt: new Date(row.updatedAt).toISOString() };

  const children = await Promise.all(
    stored.children.map(async (reference) =>
      resultRows(reference.jobId ? await getStandaloneSyncJob(reference.jobId) : null, reference),
    ),
  );
  const status = operationStatus(children);
  const stage = digikalaTransferStageForStatus(status);
  if (status !== stored.status || stage !== stored.stage) {
    await updateBackgroundRequestSnapshot({
      id,
      status: persistedStatus(status),
      executor: row.executor,
      result: { ...stored, status, stage, children },
    });
  }
  return {
    ...stored,
    status,
    stage,
    children,
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

export async function prioritizeDigikalaTransferOperation(id: string) {
  const operation = await getDigikalaTransferOperation(id);
  if (!operation) throw new Error('digikala_transfer_operation_not_found');
  const accepted: string[] = [];
  const rejected: string[] = [];
  for (const child of operation.children) {
    const row = child as Record<string, unknown>;
    const jobId = String(row.jobId ?? '');
    if (!jobId || !['queued', 'accepted'].includes(String(row.status))) {
      if (jobId) rejected.push(jobId);
      continue;
    }
    try {
      const result = await prioritizeStandaloneSyncJob(jobId);
      if (result.ok) accepted.push(jobId);
      else rejected.push(jobId);
    } catch {
      rejected.push(jobId);
    }
  }
  return { accepted, rejected };
}
