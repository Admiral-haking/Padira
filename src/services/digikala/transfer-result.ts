export type DigikalaTransferJobStatus =
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'partial'
  | 'failed'
  | 'pending_reconciliation'
  | 'timeout_unknown';

export type DigikalaTransferFailureCategory =
  | 'auth'
  | 'validation'
  | 'readback'
  | 'upstream'
  | 'timeout'
  | 'transport'
  | 'unknown';

export type DigikalaVariantOutcome =
  | 'verified'
  | 'already_exists'
  | 'pending_reconciliation'
  | 'failed';

export type DigikalaVariantResultLike = {
  created?: unknown;
  ok?: unknown;
  status?: unknown;
  error?: unknown;
  readback?: { verified?: unknown; pending?: unknown };
};

/**
 * A chunk can finish with only a subset of variant results when the worker or
 * the provider timed out. Missing rows are not proof of a provider rejection;
 * callers must keep them in reconciliation until a per-variant outcome exists.
 */
export function isUncertainDigikalaTransferResult(input: {
  status?: unknown;
  pendingConfirmation?: unknown;
  code?: unknown;
  error?: unknown;
  httpStatus?: unknown;
}): boolean {
  if (input.pendingConfirmation === true) return true;
  const status = String(input.status ?? '')
    .trim()
    .toLowerCase();
  if (
    [
      'queued',
      'accepted',
      'running',
      'partial',
      'pending_reconciliation',
      'timeout_unknown',
    ].includes(status)
  )
    return true;
  const httpStatus = Number(input.httpStatus);
  if (httpStatus === 408 || httpStatus === 429 || httpStatus >= 500) return true;
  const text = [input.code, input.error].filter(Boolean).join(' ').toLowerCase();
  return /timeout|timed out|aborted|job_unavailable|status_unavailable|reconciliation|نتیجه.*دریافت نشد/.test(
    text,
  );
}

export function resolveTransferTransportStatus(value: unknown, fallback = 200): number {
  const numeric = Number(value);
  if (Number.isInteger(numeric) && numeric >= 100 && numeric <= 599) return numeric;
  const match = String(value ?? '').match(/(?:http|status)[^0-9]*(\d{3})/i);
  const parsed = Number(match?.[1]);
  return Number.isInteger(parsed) && parsed >= 100 && parsed <= 599 ? parsed : fallback;
}

export function getDigikalaVariantOutcome(
  value: DigikalaVariantResultLike,
): DigikalaVariantOutcome {
  if (value?.readback?.verified === true && value?.created === 'already_exists')
    return 'already_exists';
  if (value?.readback?.verified === true) return 'verified';
  if (value?.readback?.pending === true) return 'pending_reconciliation';
  if (
    [
      'readback_missing',
      'readback_mismatch',
      'readback_pending',
      'ambiguous_readback',
      'accepted_without_readback',
      'accepted_unverified',
    ].includes(String(value?.created))
  ) {
    return 'pending_reconciliation';
  }
  return 'failed';
}

type TransferResultLike = {
  variantResults?: unknown;
  status?: unknown;
  error?: unknown;
  businessStatus?: unknown;
  failureCategory?: unknown;
};

function resultRows(result: TransferResultLike | undefined): DigikalaVariantResultLike[] {
  return Array.isArray(result?.variantResults)
    ? result.variantResults.filter((row): row is DigikalaVariantResultLike =>
        Boolean(row && typeof row === 'object'),
      )
    : [];
}

function classifyFailure(
  rows: DigikalaVariantResultLike[],
  result?: TransferResultLike,
): DigikalaTransferFailureCategory | undefined {
  const statuses = rows
    .map((row) => Number(row.status))
    .filter((status) => Number.isInteger(status));
  const text = [result?.error, ...rows.map((row) => row.error)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  if (/unauthorized|not authorized|احراز هویت|دسترسی مجاز نیست|http\s*401/.test(text))
    return 'auth';
  if (
    statuses.some((status) => status === 429 || status >= 500) ||
    /429|5\d\d|upstream|دیجی.?کالا/.test(text)
  )
    return 'upstream';
  if (
    rows.some(
      (row) =>
        [
          'readback_missing',
          'readback_mismatch',
          'readback_pending',
          'ambiguous_readback',
          'accepted_without_readback',
          'accepted_unverified',
        ].includes(String(row.created)) || row.readback?.pending === true,
    )
  )
    return 'readback';
  if (/timeout|timed out|etimedout|aborted/.test(text)) return 'timeout';
  if (/رنگ|سایز|تنوع معتبر|یکتا|validation|invalid|معتبر نیست/.test(text)) return 'validation';
  if (text) return 'transport';
  return undefined;
}

export function normalizeDigikalaTransferStatus(
  transportStatus: unknown,
  result?: TransferResultLike,
): DigikalaTransferJobStatus {
  const persisted = String(result?.businessStatus ?? '').toLowerCase();
  if (
    [
      'pending',
      'running',
      'succeeded',
      'partial',
      'failed',
      'pending_reconciliation',
      'timeout_unknown',
    ].includes(persisted)
  ) {
    return persisted as DigikalaTransferJobStatus;
  }
  const transport = String(transportStatus ?? '').toLowerCase();
  if (transport === 'running' || transport === 'accepted') return 'running';
  if (transport === 'failed' || transport === 'cancelled') return 'failed';
  return 'pending';
}

export function isVerifiedTransferVariant(value: DigikalaVariantResultLike): boolean {
  // A local `ok` flag is only a transport/UI hint. The destination read-back
  // is the authoritative proof that the requested variant exists and matches.
  return value?.readback?.verified === true;
}

export function summarizeDigikalaTransferResult(
  result: TransferResultLike | undefined,
  expectedCount: number,
): {
  status: DigikalaTransferJobStatus;
  verified: number;
  total: number;
  result: Record<string, unknown>;
} {
  const rows = resultRows(result);
  const total = Math.max(expectedCount, rows.length);
  const verified = rows.filter(isVerifiedTransferVariant).length;
  const explicitStatus = String(result?.status ?? '').toLowerCase();
  const failureCategory = classifyFailure(rows, result);
  const base = { ...result, verified, total, failureCategory };
  const outcomes = rows.map(getDigikalaVariantOutcome);
  const definitiveFailures = outcomes.filter((outcome) => outcome === 'failed').length;
  const pendingRows = outcomes.filter((outcome) => outcome === 'pending_reconciliation').length;

  if (!result || (!rows.length && !result.status && !result.error)) {
    return {
      status: 'pending',
      verified: 0,
      total,
      result: result ? { ...base, businessStatus: 'pending' } : {},
    };
  }
  if (total > 0 && verified === total) {
    return {
      status: 'succeeded',
      verified,
      total,
      result: { ...base, businessStatus: 'succeeded' },
    };
  }
  if (definitiveFailures > 0) {
    return {
      status: verified > 0 ? 'partial' : 'failed',
      verified,
      total,
      result: {
        ...base,
        businessStatus: verified > 0 ? 'partial' : 'failed',
        failureCategory: failureCategory ?? 'unknown',
      },
    };
  }
  if (pendingRows > 0 && verified === 0) {
    return {
      status: 'pending_reconciliation',
      verified,
      total,
      result: { ...base, businessStatus: 'pending_reconciliation' },
    };
  }
  if (pendingRows > 0) {
    return {
      status: 'partial',
      verified,
      total,
      result: { ...base, businessStatus: 'partial' },
    };
  }
  if (verified > 0 || explicitStatus === 'partial') {
    return { status: 'partial', verified, total, result: { ...base, businessStatus: 'partial' } };
  }
  return {
    status: 'failed',
    verified,
    total,
    result: { ...base, businessStatus: 'failed', failureCategory: failureCategory ?? 'unknown' },
  };
}

export function summarizeDigikalaTransferJob(
  transportStatus: unknown,
  result: TransferResultLike | undefined,
  lastError: string | null | undefined,
  expectedCount: number,
) {
  if (result && Object.keys(result).length > 0)
    return summarizeDigikalaTransferResult(result, expectedCount);

  const status = normalizeDigikalaTransferStatus(transportStatus);
  if (status === 'failed') {
    const error = lastError || 'transfer_job_failed';
    return {
      status,
      verified: 0,
      total: expectedCount,
      result: {
        businessStatus: 'failed',
        error,
        failureCategory: classifyFailure([], { error }) ?? 'unknown',
        verified: 0,
        total: expectedCount,
      },
    };
  }
  return { status, verified: 0, total: expectedCount, result: {} };
}
