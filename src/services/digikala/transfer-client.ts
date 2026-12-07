import { axiosRequest } from '@/utils/axios-request';
import { resolveTransferTransportStatus } from './transfer-result';

const TERMINAL_STATUSES = new Set([
  'succeeded',
  'partial',
  'pending_reconciliation',
  'timeout_unknown',
  'failed',
  'cancelled',
]);

export type DigikalaTransferOperationUpdate = {
  operationId: string;
  status: string;
  stage: string;
  children: Array<Record<string, unknown>>;
  variantResults: Array<Record<string, unknown>>;
  safeToRetry: boolean;
  creationRules?: Record<string, unknown>;
  progress?: {
    total: number;
    completed: number;
    succeeded: number;
    failed: number;
    updatedAt?: string;
  };
};

function operationVariantResults(children: Array<Record<string, unknown>>) {
  return children.flatMap((child) => {
    const result =
      child.result && typeof child.result === 'object'
        ? (child.result as Record<string, unknown>)
        : {};
    return Array.isArray(result.variantResults)
      ? result.variantResults.filter(
          (item): item is Record<string, unknown> =>
            Boolean(item) && typeof item === 'object' && !Array.isArray(item),
        )
      : [];
  });
}

function operationCreationRules(children: Array<Record<string, unknown>>) {
  for (const child of children) {
    const result =
      child.result && typeof child.result === 'object'
        ? (child.result as Record<string, unknown>)
        : {};
    if (result.creationRules && typeof result.creationRules === 'object')
      return result.creationRules as Record<string, unknown>;
  }
  return undefined;
}

export async function waitForDigikalaTransferOperation(
  operationId: string,
  options: {
    attempts?: number;
    intervalMs?: number;
    onUpdate?: (update: DigikalaTransferOperationUpdate) => void;
  } = {},
): Promise<DigikalaTransferOperationUpdate> {
  const attempts = Math.max(1, options.attempts ?? 360);
  const intervalMs = Math.max(0, options.intervalMs ?? 1_000);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await axiosRequest(
        `/api/digikala/transfer-operations?id=${encodeURIComponent(operationId)}`,
        {
          credentials: 'include',
          cache: 'no-store',
          timeoutMs: 30_000,
        },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        if (isTransientPollStatus(response.status) && attempt + 1 < attempts) {
          await new Promise((resolve) =>
            setTimeout(resolve, retryDelayMs(attempt, response.headers.get('retry-after'))),
          );
          continue;
        }
        throw new Error(body?.error || 'خواندن وضعیت عملیات انتقال ناموفق بود');
      }
      const operation = body?.operation ?? {};
      const children = Array.isArray(operation.children) ? operation.children : [];
      const progressRows = children.map((child: any) => child?.progress).filter(Boolean);
      const update: DigikalaTransferOperationUpdate = {
        operationId,
        status: String(operation.status ?? 'queued'),
        stage: String(operation.stage ?? 'waiting_for_worker'),
        children,
        variantResults: operationVariantResults(children),
        creationRules: operationCreationRules(children),
        safeToRetry:
          children.length > 0 && children.every((child: any) => child.safeToRetry === true),
        progress: progressRows.length
          ? {
              total: progressRows.reduce(
                (sum: number, row: any) => sum + Number(row.total ?? 0),
                0,
              ),
              completed: progressRows.reduce(
                (sum: number, row: any) => sum + Number(row.completed ?? 0),
                0,
              ),
              succeeded: progressRows.reduce(
                (sum: number, row: any) => sum + Number(row.succeeded ?? 0),
                0,
              ),
              failed: progressRows.reduce(
                (sum: number, row: any) => sum + Number(row.failed ?? 0),
                0,
              ),
            }
          : undefined,
      };
      options.onUpdate?.(update);
      if (TERMINAL_STATUSES.has(update.status)) return update;
    } catch (error) {
      if (!isTransientPollError(error) || attempt + 1 >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt, null)));
      continue;
    }
    if (attempt + 1 < attempts && intervalMs > 0)
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return {
    operationId,
    status: 'pending_reconciliation',
    stage: 'reading_back',
    children: [],
    variantResults: [],
    safeToRetry: false,
  };
}

export type DigikalaTransferPollResult = {
  result: Record<string, unknown>;
  status: string;
  pendingConfirmation: boolean;
  jobId: string;
  transportStatus?: number;
};

export type DigikalaTransferJobUpdate = {
  status: string;
  progress?: {
    total?: number;
    completed?: number;
    succeeded?: number;
    failed?: number;
    updatedAt?: string;
  };
  result: Record<string, unknown>;
  jobId: string;
  transportStatus?: number;
};

function isTransientPollStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function isTransientPollError(error: unknown): boolean {
  const text = error instanceof Error ? error.message : String(error ?? '');
  return /timeout|timed out|aborted|econnreset|econnrefused|eai_again|network|fetch failed|socket/i.test(
    text,
  );
}

function retryDelayMs(attempt: number, retryAfter: string | null): number {
  const headerSeconds = Number(retryAfter);
  if (Number.isFinite(headerSeconds) && headerSeconds >= 0)
    return Math.min(10_000, headerSeconds * 1_000);
  return Math.min(5_000, 500 + attempt * 250);
}

export async function waitForDigikalaTransferJob(
  jobId: string,
  options: {
    attempts?: number;
    intervalMs?: number;
    onUpdate?: (update: DigikalaTransferJobUpdate) => void;
  } = {},
): Promise<DigikalaTransferPollResult> {
  const attempts = Math.max(1, options.attempts ?? 360);
  const intervalMs = Math.max(0, options.intervalMs ?? 1_000);

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let response: Response;
    try {
      response = await axiosRequest(
        `/api/admin/catalog/variants/bulk/job/${encodeURIComponent(jobId)}`,
        { credentials: 'include', timeoutMs: 30_000 },
      );
    } catch (error) {
      // A timed-out read of the durable job is not evidence that the transfer
      // failed. The worker may have completed the marketplace mutation while
      // this browser poll was interrupted, so keep the outcome reconcilable.
      if (isTransientPollError(error)) {
        if (attempt + 1 < attempts) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt, null)));
          continue;
        }
        return {
          result: {},
          status: 'pending_reconciliation',
          pendingConfirmation: true,
          jobId,
        };
      }
      throw error;
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      // A proxy/marketplace 429/5xx while polling is not the transfer result.
      // Keep observing the durable job; only a non-transient response is final.
      if (isTransientPollStatus(response.status) && attempt + 1 < attempts) {
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelayMs(attempt, response.headers.get('retry-after'))),
        );
        continue;
      }
      throw new Error(body?.error || 'خواندن وضعیت انتقال ناموفق بود');
    }
    const job = body?.job;
    if (job && typeof job === 'object') {
      options.onUpdate?.({
        status: String(job.status ?? 'queued'),
        progress: job.progress,
        result: { ...(job.result ?? {}) },
        jobId,
        transportStatus:
          resolveTransferTransportStatus(job.transportStatus ?? job.lastError, 0) || undefined,
      });
    }
    if (!job || !TERMINAL_STATUSES.has(String(job.status))) {
      if (attempt + 1 < attempts && intervalMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
      continue;
    }

    return {
      result: { ...(job.result ?? {}), assign: job.result?.assign, status: job.status },
      status: String(job.status),
      pendingConfirmation: false,
      jobId,
      transportStatus:
        resolveTransferTransportStatus(job.transportStatus ?? job.lastError, 0) || undefined,
    };
  }

  return {
    result: {},
    status: 'pending_reconciliation',
    pendingConfirmation: true,
    jobId,
  };
}

export async function waitForDigikalaTransferJobs(
  jobIds: string[],
  options: {
    attempts?: number;
    intervalMs?: number;
    onUpdate?: (update: DigikalaTransferJobUpdate) => void;
  } = {},
): Promise<Map<string, DigikalaTransferPollResult>> {
  const ids = Array.from(new Set(jobIds.map(String).filter(Boolean)));
  const result = new Map<string, DigikalaTransferPollResult>();
  const pending = new Set(ids);
  const attempts = Math.max(1, options.attempts ?? 360);
  const intervalMs = Math.max(0, options.intervalMs ?? 1_000);

  for (let attempt = 0; attempt < attempts && pending.size; attempt += 1) {
    try {
      const ids = Array.from(pending);
      const batches = Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) =>
        ids.slice(index * 100, (index + 1) * 100),
      );
      const bodies = await Promise.all(
        batches.map(async (batch) => {
          const response = await axiosRequest(
            `/api/digikala/transfer-jobs?ids=${encodeURIComponent(batch.join(','))}`,
            { credentials: 'include', timeoutMs: 30_000 },
          );
          const body = await response.json().catch(() => null);
          if (!response.ok) {
            if (isTransientPollStatus(response.status)) {
              return { retry: true, retryAfter: response.headers.get('retry-after') };
            }
            throw new Error(body?.error || 'خواندن وضعیت انتقال ناموفق بود');
          }
          return { retry: false, jobs: Array.isArray(body?.jobs) ? body.jobs : [] };
        }),
      );
      const transient = bodies.find((body) => body.retry);
      if (transient) {
        if (attempt + 1 >= attempts) {
          for (const id of pending)
            result.set(id, {
              result: {},
              status: 'pending_reconciliation',
              pendingConfirmation: true,
              jobId: id,
            });
          return result;
        }
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelayMs(attempt, transient.retryAfter ?? null)),
        );
        continue;
      }
      for (const body of bodies) {
        for (const job of body.jobs ?? []) {
          const id = String(job?._id ?? '');
          if (!id || !pending.has(id)) continue;
          const status = String(job.status ?? 'queued');
          const update: DigikalaTransferJobUpdate = {
            status,
            progress: job.progress,
            result: { ...(job.result ?? {}) },
            jobId: id,
            transportStatus:
              resolveTransferTransportStatus(job.transportStatus ?? job.lastError, 0) || undefined,
          };
          options.onUpdate?.(update);
          if (TERMINAL_STATUSES.has(status)) {
            result.set(id, {
              result: { ...(job.result ?? {}), status },
              status,
              pendingConfirmation: false,
              jobId: id,
              transportStatus:
                resolveTransferTransportStatus(job.transportStatus ?? job.lastError, 0) ||
                undefined,
            });
            pending.delete(id);
          }
        }
      }
    } catch (error) {
      if (!isTransientPollError(error)) throw error;
      if (attempt + 1 >= attempts) {
        for (const id of pending)
          result.set(id, {
            result: {},
            status: 'pending_reconciliation',
            pendingConfirmation: true,
            jobId: id,
          });
        return result;
      }
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt, null)));
    }
    if (pending.size && attempt + 1 < attempts && intervalMs > 0)
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  for (const id of pending)
    result.set(id, {
      result: {},
      status: 'pending_reconciliation',
      pendingConfirmation: true,
      jobId: id,
    });
  return result;
}
