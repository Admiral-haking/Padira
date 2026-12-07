import { MarketplaceValidationError } from './validation';

export type MarketplaceOperationState =
  | 'queued'
  | 'pending_confirmation'
  | 'pending_reconciliation'
  | 'confirmed'
  | 'verified'
  | 'partial'
  | 'failed';

export type MarketplaceErrorCode =
  | 'validation'
  | 'readback_mismatch'
  | 'unauthorized'
  | 'forbidden'
  | 'method_not_allowed'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'upstream'
  | 'timeout'
  | 'network'
  | 'unknown';

function marketplaceStatus(error: unknown): number {
  const value = error as {
    status?: unknown;
    response?: { status?: unknown };
  };
  const status = Number(value?.status ?? value?.response?.status);
  return Number.isFinite(status) ? status : 0;
}

function marketplaceBody(error: unknown): unknown {
  const value = error as {
    data?: unknown;
    response?: { data?: unknown };
  };
  return value?.data ?? value?.response?.data;
}

function isProviderDuplicate(error: unknown): boolean {
  const body = marketplaceBody(error);
  const code = typeof body === 'object' && body !== null ? (body as any).code : undefined;
  let serialized = '';
  try {
    serialized = JSON.stringify(body ?? '');
  } catch {
    serialized = String(body ?? '');
  }
  const message = `${error instanceof Error ? error.message : ''} ${serialized}`;
  return Number(code) === 11000 || /(?:duplicate|already exists|تکراری)/i.test(message);
}

export function classifyMarketplaceError(error: unknown): MarketplaceErrorCode {
  if (error instanceof MarketplaceReadbackMismatchError) return 'readback_mismatch';
  if (error instanceof MarketplaceValidationError) return 'validation';
  if (isProviderDuplicate(error)) return 'conflict';
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (message.includes('digikala_sales_locked_or_inactive')) return 'conflict';
  if (/readback_(?:mismatch|missing|pending)/i.test(message)) return 'readback_mismatch';
  if (/\b(?:timed?\s*out|timeout)\b/i.test(message)) return 'timeout';
  if (/rate[_ -]?limited|\b429\b/i.test(message)) return 'rate_limited';
  if (/\b(?:network|dns|eai_again|enotfound|econnreset)\b/i.test(message)) return 'network';
  if (/\bupstream\b|\b5\d\d\b/i.test(message)) return 'upstream';
  const status = marketplaceStatus(error);
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 405) return 'method_not_allowed';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate_limited';
  if (status === 408 || status === 504) return 'timeout';
  if (status === 400 || status === 422) return 'validation';
  if (status >= 500) return 'upstream';
  if (status >= 400) return 'unknown';
  const code = String((error as { code?: unknown })?.code ?? '').toUpperCase();
  if (['ETIMEDOUT', 'ECONNABORTED', 'ESOCKETTIMEDOUT'].includes(code)) return 'timeout';
  if (code.startsWith('E')) return 'network';
  return 'unknown';
}

export function marketplaceErrorDetails(error: unknown): {
  code: MarketplaceErrorCode;
  status?: number;
  upstream: unknown;
} {
  const status = marketplaceStatus(error);
  return {
    code: classifyMarketplaceError(error),
    status: Number.isFinite(status) && status > 0 ? status : undefined,
    upstream: marketplaceBody(error),
  };
}

export function marketplaceResponseMessage(error: unknown, operationState?: string): string {
  if (error === undefined || error === null) {
    return operationState ? `marketplace_sync_${operationState}` : 'marketplace_response_recorded';
  }
  const code = marketplaceErrorDetails(error).code;
  return `marketplace_sync_${code}${operationState ? `:${operationState}` : ''}`;
}

function isRetryableMarketplaceError(error: unknown): boolean {
  if (isProviderDuplicate(error)) return false;
  const status = marketplaceStatus(error);
  if ([408, 425, 429, 500, 502, 503, 504].includes(status)) return true;
  return ['ETIMEDOUT', 'ECONNABORTED', 'ESOCKETTIMEDOUT', 'ECONNRESET', 'EAI_AGAIN'].includes(
    String((error as { code?: unknown })?.code ?? '').toUpperCase(),
  );
}

function retryAfterDelayMs(error: unknown, fallback: number): number {
  const value = error as {
    response?: { headers?: Record<string, unknown> };
    data?: { retry_after?: unknown; rate_limit?: { resetTime?: { date?: unknown } } };
  };
  const headers = value?.response?.headers ?? {};
  const retryAfter = headers['retry-after'] ?? headers['Retry-After'] ?? value?.data?.retry_after;
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(30_000, seconds * 1000);
  const resetDate = value?.data?.rate_limit?.resetTime?.date;
  const resetMs = resetDate ? new Date(String(resetDate)).getTime() - Date.now() : NaN;
  return Number.isFinite(resetMs) && resetMs >= 0 ? Math.min(30_000, resetMs + 250) : fallback;
}

export async function withMarketplaceRetry<T>(options: {
  operation: () => Promise<T>;
  attempts?: number;
  baseDelayMs?: number;
}): Promise<T> {
  const attempts = Math.max(1, Math.floor(options.attempts ?? 3));
  const baseDelayMs = Math.max(0, Math.floor(options.baseDelayMs ?? 500));
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await options.operation();
    } catch (error) {
      if (attempt >= attempts || !isRetryableMarketplaceError(error)) throw error;
      const delay = retryAfterDelayMs(error, baseDelayMs * 2 ** (attempt - 1));
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

export async function pollMarketplaceReadback<T>(options: {
  read: () => Promise<T>;
  matches: (value: T) => boolean;
  describeMismatch?: (value: T) => string;
  attempts?: number;
  delayMs?: number;
}): Promise<T> {
  const attempts = Math.max(1, Math.floor(options.attempts ?? 6));
  const delayMs = Math.max(0, Math.floor(options.delayMs ?? 1000));
  let last: T | undefined;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      last = await options.read();
      if (options.matches(last)) return last;
      if (attempt === attempts) {
        throw new MarketplaceReadbackMismatchError(
          options.describeMismatch?.(last) ?? 'marketplace read-back mismatch',
          last,
        );
      }
    } catch (error) {
      lastError = error;
      if (attempt === attempts) throw error;
    }
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  if (last !== undefined) {
    throw new MarketplaceReadbackMismatchError(
      options.describeMismatch?.(last) ?? 'marketplace read-back mismatch',
      last,
    );
  }
  throw lastError instanceof Error ? lastError : new Error('marketplace read-back failed');
}

export class MarketplaceReadbackMismatchError extends Error {
  readonly observed: unknown;

  constructor(message: string, observed: unknown) {
    super(message);
    this.name = 'MarketplaceReadbackMismatchError';
    this.observed = observed;
  }
}

/**
 * Shared mutation boundary for marketplace adapters. A successful transport
 * response is deliberately not considered success until the optional read-back
 * matcher confirms the value persisted upstream.
 */
export async function executeMarketplaceMutation<TResponse, TObserved = TResponse>(options: {
  execute: () => Promise<TResponse>;
  readback?: () => Promise<TObserved>;
  matches?: (observed: TObserved) => boolean;
  describeMismatch?: (observed: TObserved) => string;
  attempts?: number;
  baseDelayMs?: number;
  readbackAttempts?: number;
  readbackDelayMs?: number;
}): Promise<{ response: TResponse; observed?: TObserved }> {
  const response = await withMarketplaceRetry({
    operation: options.execute,
    attempts: options.attempts,
    baseDelayMs: options.baseDelayMs,
  });
  if (!options.readback) return { response };

  let observed: TObserved;
  try {
    observed = await pollMarketplaceReadback({
      read: options.readback,
      matches: options.matches ?? (() => true),
      attempts: options.readbackAttempts,
      delayMs: options.readbackDelayMs,
    });
  } catch (error) {
    if (error instanceof MarketplaceReadbackMismatchError && options.describeMismatch) {
      throw new MarketplaceReadbackMismatchError(
        options.describeMismatch(error.observed as TObserved),
        error.observed,
      );
    }
    throw error;
  }
  if (options.matches && !options.matches(observed)) {
    throw new MarketplaceReadbackMismatchError(
      options.describeMismatch?.(observed) ?? 'marketplace_readback_mismatch',
      observed,
    );
  }
  return { response, observed };
}
