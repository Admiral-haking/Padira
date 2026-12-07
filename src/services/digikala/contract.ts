export type DigikalaFailureCategory =
  | 'rate_limit'
  | 'timeout'
  | 'upstream'
  | 'validation'
  | 'authorization'
  | 'mapping'
  | 'read_back';

export type DigikalaRateLimitState = {
  max?: number;
  current?: number;
  resetTime?: { date?: string; timezone?: string } | null;
};

export type DigikalaResponseEnvelope<T> = {
  ok: boolean;
  httpStatus?: number;
  providerCode?: string;
  data?: T;
  rawRedacted?: unknown;
  requestId?: string;
  rateLimit?: DigikalaRateLimitState;
  failureCategory?: DigikalaFailureCategory;
};

export function classifyDigikalaFailure(status?: number): {
  httpStatus?: number;
  failureCategory: DigikalaFailureCategory;
} {
  if (status === 401 || status === 403) {
    return { httpStatus: status, failureCategory: 'authorization' };
  }
  if (status === 408 || status === 504) {
    return { httpStatus: status, failureCategory: 'timeout' };
  }
  if (status === 429) return { httpStatus: status, failureCategory: 'rate_limit' };
  if (status === 400 || status === 422) {
    return { httpStatus: status, failureCategory: 'validation' };
  }
  if (typeof status === 'number' && status >= 500) {
    return { httpStatus: status, failureCategory: 'upstream' };
  }
  return { httpStatus: status, failureCategory: 'read_back' };
}

const SENSITIVE_KEY = /(authorization|token|secret|password|cookie|api[-_]?key|credential)/i;

export function redactDigikalaPayload(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[TRUNCATED]';
  if (typeof value === 'string') return value.slice(0, 50_000);
  if (Array.isArray(value))
    return value.slice(0, 200).map((item) => redactDigikalaPayload(item, depth + 1));
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .slice(0, 200)
      .map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key) ? '[REDACTED]' : redactDigikalaPayload(item, depth + 1),
      ]),
  );
}

export function assertDigikalaSandboxUrl(rawUrl: string): string {
  const url = new URL(rawUrl);
  const productionHosts = new Set(['seller.digikala.com', 'api.digikala.com', 'digikala.com']);
  if (productionHosts.has(url.hostname) || url.hostname.endsWith('.digikala.com')) {
    throw new Error('DIGIKALA_SANDBOX_URL must not target production');
  }
  if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
    throw new Error('DIGIKALA_SANDBOX_URL must use a local sandbox host');
  }
  return url.toString().replace(/\/$/, '');
}
