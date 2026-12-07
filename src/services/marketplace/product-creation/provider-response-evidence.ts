const MAX_SUMMARY_LENGTH = 4096;
const REDACTED = '[REDACTED]';
const SENSITIVE_KEY =
  /(authorization|cookie|set-cookie|token|secret|password|api[-_]?key|credential)/i;

export type ProviderResponseSummary = {
  text: string;
  truncated: boolean;
};

export type ProviderResponseEvidence = {
  attempt: number;
  requestId: string;
  platform: string;
  vendorId: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  httpStatus?: number;
  providerStatus?: string;
  classification: string;
  readbackVerified: boolean;
  requestSummary: ProviderResponseSummary;
  responseSummary: ProviderResponseSummary;
  redacted: true;
};

function redact(value: unknown, key?: string): unknown {
  if (key && SENSITIVE_KEY.test(key)) return REDACTED;
  if (typeof value === 'string') {
    return value.replace(/Bearer\s+[^\s]+/gi, 'Bearer [REDACTED]');
  }
  if (Array.isArray(value)) return value.map((entry) => redact(entry));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([entryKey, entry]) => [
        entryKey,
        redact(entry, entryKey),
      ]),
    );
  }
  return value;
}

function summary(value: unknown): ProviderResponseSummary {
  let text: string;
  try {
    const redacted = redact(value);
    text = typeof redacted === 'string' ? redacted : JSON.stringify(redacted ?? null);
  } catch {
    text = '[unavailable]';
  }

  if (text.length <= MAX_SUMMARY_LENGTH) return { text, truncated: false };
  return {
    text: `${text.slice(0, MAX_SUMMARY_LENGTH - 1)}…`,
    truncated: true,
  };
}

function normalizeErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const value = (error as Record<string, unknown>).code;
  return typeof value === 'string' ? value.toLowerCase() : '';
}

function classify(input: {
  httpStatus?: number;
  error?: unknown;
  readbackVerified?: boolean;
}): string {
  const code = normalizeErrorCode(input.error);
  if (code.includes('timeout') || code === 'etimedout') return 'timeout';
  if (input.httpStatus === 429) return 'rate_limit';
  if (input.httpStatus === 401) return 'authentication';
  if (input.httpStatus === 403) return 'authorization';
  if (input.httpStatus === 400 || input.httpStatus === 422) return 'validation';
  if (typeof input.httpStatus === 'number' && input.httpStatus >= 500) return 'upstream';
  if (
    input.readbackVerified === false &&
    (input.httpStatus ?? 0) >= 200 &&
    (input.httpStatus ?? 0) < 300
  )
    return 'readback_mismatch';
  return input.error ? 'provider_error' : 'success';
}

function providerStatus(response: unknown): string | undefined {
  if (!response || typeof response !== 'object') return undefined;
  const value =
    (response as Record<string, unknown>).providerStatus ??
    (response as Record<string, unknown>).status ??
    (response as Record<string, unknown>).businessStatus;
  return typeof value === 'string' ? value : undefined;
}

export function buildProviderResponseEvidence(input: {
  platform: string;
  vendorId: string;
  requestId: string;
  attempt: number;
  startedAt: string;
  finishedAt: string;
  httpStatus?: number;
  request: unknown;
  response: unknown;
  readbackVerified?: boolean;
  error?: unknown;
}): ProviderResponseEvidence {
  const started = Date.parse(input.startedAt);
  const finished = Date.parse(input.finishedAt);
  const durationMs =
    Number.isFinite(started) && Number.isFinite(finished) ? Math.max(0, finished - started) : 0;

  return {
    attempt: input.attempt,
    requestId: input.requestId,
    platform: input.platform,
    vendorId: input.vendorId,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    durationMs,
    httpStatus: input.httpStatus,
    providerStatus: providerStatus(input.response),
    classification: classify(input),
    readbackVerified: input.readbackVerified === true,
    requestSummary: summary(input.request),
    responseSummary: summary(input.response),
    redacted: true,
  };
}
