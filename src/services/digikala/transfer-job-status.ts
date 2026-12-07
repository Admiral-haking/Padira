import { resolveTransferTransportStatus, summarizeDigikalaTransferJob } from './transfer-result';

export type DigikalaTransferProgress = {
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  updatedAt?: string | Date;
};

export function buildDigikalaTransferJobView(input: {
  transportStatus: unknown;
  result?: Record<string, unknown> | null;
  lastError?: string | null;
  expectedCount: number;
  progress?: Partial<DigikalaTransferProgress> | null;
}) {
  const transportStatus = String(input.transportStatus ?? '').toLowerCase();
  const active =
    transportStatus === 'queued' || transportStatus === 'accepted' || transportStatus === 'running';
  const summary = summarizeDigikalaTransferJob(
    transportStatus,
    input.result ?? undefined,
    input.lastError,
    input.expectedCount,
  );
  const status = active ? (transportStatus === 'running' ? 'running' : 'queued') : summary.status;
  const progress = input.progress
    ? {
        total: Number(input.progress.total ?? input.expectedCount),
        completed: Number(input.progress.completed ?? 0),
        succeeded: Number(input.progress.succeeded ?? 0),
        failed: Number(input.progress.failed ?? 0),
        ...(input.progress.updatedAt ? { updatedAt: input.progress.updatedAt } : {}),
      }
    : {
        total: summary.total,
        completed: active ? 0 : summary.total,
        succeeded: active ? 0 : summary.verified,
        failed: active ? 0 : Math.max(0, summary.total - summary.verified),
      };
  return {
    status,
    result: active ? (input.result ?? {}) : summary.result,
    progress,
    transportStatus:
      resolveTransferTransportStatus(
        (input.result as Record<string, unknown> | null | undefined)?.transportStatus ??
          input.lastError,
        0,
      ) || undefined,
  };
}
