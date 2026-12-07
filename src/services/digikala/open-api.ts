import { axiosRequest } from '@/utils/axios-request';
import { getDgkToken } from '@/digikala/utils/token';
import { logErrorLater } from '@/observability/error-log';
import { getDgkSelfTokenUserAgent } from '@/digikala/utils/user-agent';
import { DateTime } from 'luxon';
import { classifyDigikalaFailure, redactDigikalaPayload } from './contract';
import { validateDigikalaSdkMutation } from '@/services/marketplace/digikala-sdk-contract';

const DGK_OPEN_API_BASE = 'https://seller.digikala.com/open-api/v1';

export type DgkOpenApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const METHOD_WITH_BODY = new Set<DgkOpenApiMethod>(['POST', 'PUT', 'PATCH', 'DELETE']);
export function getDigikalaReadTimeoutMs(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 120_000) : 60_000;
}

// Seller read-back can legitimately take longer than the old 20s default while
// the same vendor bucket is paced. Keep it bounded and configurable rather than
// turning a slow upstream into an unbounded request.
const DGK_READ_TIMEOUT_MS = getDigikalaReadTimeoutMs(process.env.DGK_READ_TIMEOUT_MS);
// Digikala's quota is seller-wide and is shared with the worker and the other
// PM2 web process. A full second between reads prevents retry bursts from
// turning one stale panel refresh into another 429 storm.
const DGK_READ_GAP_MS = Number(process.env.DGK_READ_GAP_MS ?? 1_000);
const DGK_VARIANTS_READ_GAP_MS = Number(process.env.DGK_VARIANTS_READ_GAP_MS ?? 4_000);
const DGK_READ_FAILURE_THRESHOLD = 3;
const DGK_READ_CIRCUIT_COOLDOWN_MS = 45_000;
const readTails = new Map<string, Promise<void>>();
const inFlightReads = new Map<string, Promise<unknown>>();
const completedReads = new Map<string, { expiresAt: number; value: unknown }>();
const DGK_READ_CACHE_MS = Number(process.env.DGK_READ_CACHE_MS ?? 8_000);
const mutationTails = new Map<string, Promise<void>>();
const mutationNextAllowedAt = new Map<string, number>();
const readCooldownUntil = new Map<string, number>();
const readFailureState = new Map<string, { consecutive: number; openUntil: number }>();

export type DgkOpenApiReadMetrics = {
  requests: number;
  cacheHits: number;
  coalesced: number;
  queued: number;
  queueWaitMs: number;
  rateLimited: number;
  retries: number;
};

const readMetrics = new Map<string, DgkOpenApiReadMetrics>();

function recordDgkReadMetric(vendorId: string, patch: Partial<DgkOpenApiReadMetrics>) {
  const current = readMetrics.get(vendorId) ?? {
    requests: 0,
    cacheHits: 0,
    coalesced: 0,
    queued: 0,
    queueWaitMs: 0,
    rateLimited: 0,
    retries: 0,
  };
  readMetrics.set(vendorId, {
    ...current,
    ...Object.fromEntries(
      Object.entries(patch).map(([key, value]) => [
        key,
        Number(current[key as keyof DgkOpenApiReadMetrics] ?? 0) + Number(value ?? 0),
      ]),
    ),
  });
}

export function getDgkOpenApiReadMetrics(vendorId?: string) {
  if (vendorId) return { ...(readMetrics.get(vendorId) ?? {}) };
  return Object.fromEntries([...readMetrics.entries()].map(([key, value]) => [key, { ...value }]));
}

function retryableReadStatus(status: number) {
  return status === 502 || status === 503 || status === 504;
}

function markReadFailure(vendorId: string) {
  const previous = readFailureState.get(vendorId);
  const consecutive = (previous?.consecutive ?? 0) + 1;
  const openUntil =
    consecutive >= DGK_READ_FAILURE_THRESHOLD
      ? Date.now() + DGK_READ_CIRCUIT_COOLDOWN_MS
      : (previous?.openUntil ?? 0);
  readFailureState.set(vendorId, { consecutive, openUntil });
  if (openUntil > Date.now()) readCooldownUntil.set(vendorId, openUntil);
}

function markReadSuccess(vendorId: string) {
  readFailureState.delete(vendorId);
  readCooldownUntil.delete(vendorId);
}

function assertReadCircuitClosed(vendorId: string) {
  const state = readFailureState.get(vendorId);
  if (!state || state.openUntil <= Date.now()) return;
  const error = new Error(
    'Digikala read circuit is cooling down after repeated upstream timeouts',
  ) as Error & {
    status?: number;
    data?: unknown;
  };
  error.status = 504;
  error.data = {
    error: 'digikala_upstream_circuit_open',
    retryAfterMs: state.openUntil - Date.now(),
  };
  throw error;
}

function digikalaRetryAfterMs(response: Response, attempt: number) {
  const header = response.headers.get('retry-after');
  const seconds = header == null ? NaN : Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(30_000, seconds * 1000);
  return Math.min(30_000, Math.max(10_000, attempt * 10_000));
}

export function parseDgkRateLimitResetMs(
  input: {
    retryAfter?: unknown;
    current?: unknown;
    max?: unknown;
    resetTime?: { date?: unknown; timezone?: unknown } | null;
  },
  now = Date.now(),
): number {
  const retryAfter = Number(input.retryAfter);
  if (Number.isFinite(retryAfter) && retryAfter >= 0) return Math.round(retryAfter * 1000);
  const current = Number(input.current);
  const max = Number(input.max);
  if (Number.isFinite(current) && Number.isFinite(max) && current < max) return 0;
  const date = String(input.resetTime?.date ?? '').trim();
  if (!date) return 0;
  const parsed = DateTime.fromISO(date.replace(' ', 'T'), {
    zone: String(input.resetTime?.timezone || 'UTC'),
  });
  if (!parsed.isValid) return 0;
  return Math.max(0, parsed.toMillis() - now);
}

async function responseRateLimitWaitMs(response: Response, now = Date.now()): Promise<number> {
  const retryAfter = response.headers.get('retry-after');
  let rateLimit: any = undefined;
  if (/json/i.test(response.headers.get('content-type') || '')) {
    const body = await response
      .clone()
      .json()
      .catch(() => undefined);
    rateLimit = body?.data?.rate_limit ?? body?.rate_limit;
  }
  const waitMs = parseDgkRateLimitResetMs(
    {
      retryAfter,
      current: rateLimit?.current,
      max: rateLimit?.max,
      resetTime: rateLimit?.resetTime,
    },
    now,
  );
  return waitMs;
}

async function requestDgkReadWithTransportRetry(url: URL, init: RequestInit): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await axiosRequest(url, init);
    } catch (error) {
      lastError = error;
      const text = error instanceof Error ? error.message : String(error);
      const code = String((error as { code?: unknown })?.code ?? '');
      const transient =
        code === 'ECONNABORTED' ||
        code === 'ETIMEDOUT' ||
        /timeout|socket hang up|ECONNRESET/i.test(text);
      if (!transient || attempt === 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  throw lastError;
}

async function waitForDgkMutation(vendorId: string): Promise<void> {
  const previous = mutationTails.get(vendorId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  mutationTails.set(
    vendorId,
    previous.then(() => current),
  );
  await previous.catch(() => undefined);
  try {
    const gapMs = Math.max(1_000, Number(process.env.DGK_MUTATION_GAP_MS ?? 2_000));
    const delay = Math.max(0, (mutationNextAllowedAt.get(vendorId) ?? 0) - Date.now());
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    mutationNextAllowedAt.set(vendorId, Date.now() + gapMs);
  } finally {
    release();
  }
}

function isReplaySafeMutation(method: DgkOpenApiMethod) {
  return method === 'PUT' || method === 'PATCH' || method === 'DELETE';
}

function flattenDgkMessages(value: unknown, prefix = ''): string[] {
  type Visit = { value: unknown; prefix: string; depth: number };
  const stack: Visit[] = [{ value, prefix, depth: 0 }];
  const seen = new WeakSet<object>();
  const messages: string[] = [];
  let visited = 0;

  // Provider error bodies are diagnostics only. Traverse them iteratively and
  // with hard bounds so a malformed/cyclic 400 body can never take down the
  // request handler with `Maximum call stack size exceeded`.
  while (stack.length && visited < 2_000) {
    const current = stack.pop()!;
    visited += 1;
    if (current.depth > 32) continue;
    if (typeof current.value === 'string' && current.value.trim()) {
      messages.push(
        current.prefix ? `${current.prefix}: ${current.value.trim()}` : current.value.trim(),
      );
      continue;
    }
    if (!current.value || typeof current.value !== 'object') continue;
    if (seen.has(current.value)) continue;
    seen.add(current.value);

    if (Array.isArray(current.value)) {
      for (let index = Math.min(current.value.length, 200) - 1; index >= 0; index -= 1) {
        stack.push({
          value: current.value[index],
          prefix: current.prefix,
          depth: current.depth + 1,
        });
      }
      continue;
    }

    const record = current.value as Record<string, unknown>;
    for (const key of ['message', 'detail']) {
      const item = record[key];
      if (typeof item === 'string' && item.trim()) {
        messages.push(current.prefix ? `${current.prefix}: ${item.trim()}` : item.trim());
      }
    }
    const entries = Object.entries(record).filter(([key]) => key !== 'message' && key !== 'detail');
    for (let index = Math.min(entries.length, 200) - 1; index >= 0; index -= 1) {
      const [key, item] = entries[index];
      stack.push({
        value: item,
        prefix: current.prefix ? `${current.prefix}.${key}` : key,
        depth: current.depth + 1,
      });
    }
  }
  return messages;
}

function safeJsonForError(value: unknown): string {
  try {
    return JSON.stringify(value ?? '');
  } catch {
    return '[unserializable provider error]';
  }
}

function isExpectedIdempotentDgkResponse(status: number | undefined, data: unknown) {
  if (status !== 400) return false;
  const text = `${getDgkErrorMessage(data)} ${safeJsonForError(data)}`.toLowerCase();
  return /این تنوع قبلا ساخته شده|این تنوع قبلاً ساخته شده|variant.*already|already.*(created|exists)/i.test(
    text,
  );
}

export function getDgkErrorMessage(data: unknown) {
  const messages = flattenDgkMessages(data);
  return [...new Set(messages)].slice(0, 8).join(' — ').slice(0, 1000);
}

export function getDgkFriendlyErrorMessage(status: number | undefined, data: unknown) {
  const raw = getDgkErrorMessage(data);
  const text = `${raw} ${typeof data === 'string' ? data : safeJsonForError(data)}`.toLowerCase();
  if (status === 401 || /token.*(expired|invalid)|invalid authorization|احراز هویت/.test(text)) {
    return 'دسترسی دیجی‌کالا معتبر نیست یا منقضی شده است؛ اتصال همین غرفه را دوباره تأیید کنید.';
  }
  if (
    status === 403 ||
    /not allowed|access denied|forbidden|اجازه دسترسی|دسترسی به این منبع/.test(text)
  ) {
    return 'این غرفه برای ثبت کالا در این منبع دیجی‌کالا مجوز ندارد؛ Scope «product» و «variant» را برای همین غرفه فعال و اتصال را دوباره تأیید کنید.';
  }
  if (/seller.?code.?missing|کد فروشنده/.test(text)) {
    return 'کد فروشندگی این غرفه ثبت نشده است؛ ابتدا کد فروشندگی دیجی‌کالا را در تنظیمات اتصال وارد کنید.';
  }
  if (status === 429)
    return 'محدودیت درخواست دیجی‌کالا فعال است؛ عملیات در صف قرار می‌گیرد و بعداً دوباره بررسی می‌شود.';
  if (status === 504 || /timeout|etimedout/.test(text))
    return 'پاسخ دیجی‌کالا دیر رسید؛ نتیجه ثبت نامشخص است و باید با استعلام مجدد بررسی شود.';
  return raw || 'خطای نامشخص دیجی‌کالا';
}

function logDgkOpenApiAttempt(input: {
  vendorId: string;
  method: DgkOpenApiMethod;
  path: string;
  body?: unknown;
  status?: number;
  response?: unknown;
  durationMs: number;
  error?: unknown;
}) {
  // Never persist authorization headers or raw tokens. The vendor id and the
  // sanitized payload are enough to correlate a marketplace failure.
  const idempotentDuplicate = isExpectedIdempotentDgkResponse(
    input.status,
    input.response ?? input.error,
  );
  const deferredCreationRules =
    input.method === 'GET' && input.status === 400 && /variants\/creation\/\d+/.test(input.path);
  logErrorLater({
    // Digikala intentionally returns 400 for creation rules before seller
    // assignment on some products. The route turns this into the explicit
    // deferred state; keep it out of the open-error queue while preserving the
    // response in diagnostics and the dialog warning.
    level:
      idempotentDuplicate || deferredCreationRules
        ? 'info'
        : input.error || !input.status || input.status >= 400
          ? 'error'
          : 'info',
    category: 'marketplace',
    source: 'digikala.openapi.request',
    message: idempotentDuplicate
      ? `Digikala OpenAPI ${input.method} ${input.status} (idempotent duplicate)`
      : input.error
        ? input.error instanceof Error
          ? input.error.message
          : String(input.error)
        : `Digikala OpenAPI ${input.method} ${input.status}`,
    statusCode: input.status,
    method: input.method,
    route: `/open-api/v1/${input.path}`,
    error: input.error,
    metadata: {
      platform: 'digikala',
      vendorId: input.vendorId,
      body: redactDigikalaPayload(input.body),
      response: redactDigikalaPayload(input.response),
      failureCategory: classifyDigikalaFailure(input.status).failureCategory,
      durationMs: input.durationMs,
    },
  });
}

async function readDgkResponseForLog(response: Response, contentType: string) {
  // `raw` callers still need the original response stream. Read a clone and
  // cap the diagnostic payload so a large/binary upstream response cannot
  // exhaust memory or flood the error-log collection.
  if (/json|text|xml|javascript/i.test(contentType)) {
    const text = await response
      .clone()
      .text()
      .catch(() => '');
    if (!text) return undefined;
    try {
      return JSON.parse(text.slice(0, 50_000));
    } catch {
      return text.slice(0, 50_000);
    }
  }
  return { contentType, bodyLogged: false, reason: 'non_text_response' };
}

function normalizePath(path: string | string[]) {
  const joined = Array.isArray(path) ? path.join('/') : path;
  const clean = joined
    .replace(/^\/+/, '')
    .replace(/^open-api\/v1\/?/, '')
    .replace(/\.\./g, '')
    .trim();

  return clean;
}

export function buildDgkOpenApiUrl(path: string | string[], searchParams?: URLSearchParams) {
  const cleanPath = normalizePath(path);
  const url = new URL(`${DGK_OPEN_API_BASE}/${cleanPath}`);

  searchParams?.forEach((value, key) => {
    // `vendorId` selects the local seller account and `raw` is a transport flag
    // for the proxy route; neither is part of the documented upstream query.
    if (key === 'vendorId' || key === 'raw') return;
    // Digikala removed the legacy `digikala` delivery type. Normalize stale
    // admin tabs and persisted links at the proxy boundary.
    url.searchParams.append(
      key,
      key === 'delivery_type' && value === 'digikala' ? 'seller' : value,
    );
  });

  return url;
}

async function requestDgkOpenApi<T = unknown>({
  vendorId,
  method,
  path,
  searchParams,
  body,
  bodyType = 'json',
  raw = false,
}: {
  vendorId: string;
  method: DgkOpenApiMethod;
  path: string | string[];
  searchParams?: URLSearchParams;
  body?: unknown;
  bodyType?: 'json' | 'formData';
  raw?: boolean;
}): Promise<{ data: T; status: number; contentType: string; response?: Response }> {
  if (method === 'GET') recordDgkReadMetric(vendorId, { requests: 1 });
  const sdkContract = validateDigikalaSdkMutation({
    method,
    path: `/open-api/v1/${normalizePath(path)}`,
    body,
  });
  if (!sdkContract.valid) {
    const error = new Error('Digikala SDK contract validation failed') as Error & {
      status?: number;
      code?: string;
      data?: unknown;
    };
    error.status = 422;
    error.code = 'DIGIKALA_SDK_CONTRACT_INVALID';
    error.data = { issues: sdkContract.issues };
    throw error;
  }
  const url = buildDgkOpenApiUrl(path, searchParams);
  const headers: HeadersInit = {
    Accept: 'application/json',
    Authorization: `Bearer ${await getDgkToken(vendorId)}`,
    'User-Agent': await getDgkSelfTokenUserAgent(vendorId),
  };

  // Digikala's current Seller API contract declares content-type on all
  // routes, including GET validation/configuration endpoints. Some seller
  // routes answer with a generic 400 when this header is omitted. Do not set
  // it for multipart requests: the runtime must add that request's boundary.
  if (method === 'GET' || bodyType === 'json') headers['Content-Type'] = 'application/json';

  const init: RequestInit = {
    method,
    headers,
    ...(method === 'GET' ? { timeoutMs: DGK_READ_TIMEOUT_MS } : {}),
  };

  if (METHOD_WITH_BODY.has(method) && body !== undefined && bodyType === 'json') {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  if (METHOD_WITH_BODY.has(method) && body !== undefined && bodyType === 'formData') {
    init.body = body as BodyInit;
  }

  // Retry a 429 at most once. The seller quota is shared by the web process and
  // the worker; repeating the same request three times here amplified the
  // throttle storm and produced thousands of duplicate 429 records. The
  // vendor bucket is cooled down from Retry-After/rate_limit.resetTime and the
  // durable caller can retry later without a tight loop.
  const startedAt = Date.now();
  let response: Response;
  try {
    if (method !== 'GET') await waitForDgkMutation(vendorId);
    response = await requestDgkReadWithTransportRetry(url, init);
    for (
      let attempt = 1;
      attempt <= 1 && response.status === 429 && (method === 'GET' || isReplaySafeMutation(method));
      attempt += 1
    ) {
      if (method === 'GET') recordDgkReadMetric(vendorId, { rateLimited: 1, retries: 1 });
      const waitMs =
        (await responseRateLimitWaitMs(response)) || digikalaRetryAfterMs(response, attempt);
      if (method === 'GET') readCooldownUntil.set(vendorId, Date.now() + waitMs);
      else
        mutationNextAllowedAt.set(
          vendorId,
          Math.max(mutationNextAllowedAt.get(vendorId) ?? 0, Date.now() + waitMs),
        );
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      if (method !== 'GET') await waitForDgkMutation(vendorId);
      response = await requestDgkReadWithTransportRetry(url, init);
    }
    if (response.status === 429) {
      const waitMs = (await responseRateLimitWaitMs(response)) || 15_000;
      if (method === 'GET') readCooldownUntil.set(vendorId, Date.now() + Math.min(120_000, waitMs));
      else
        mutationNextAllowedAt.set(
          vendorId,
          Math.max(mutationNextAllowedAt.get(vendorId) ?? 0, Date.now() + waitMs),
        );
    }
    // A gateway timeout is an unknown outcome, not a signal to immediately
    // multiply traffic. Allow one delayed retry only; after repeated failures
    // the per-vendor circuit breaker below pauses reads for a short window.
    if (retryableReadStatus(response.status) && method === 'GET') {
      markReadFailure(vendorId);
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      assertReadCircuitClosed(vendorId);
      response = await requestDgkReadWithTransportRetry(url, init);
    }
  } catch (error) {
    // Axios timeouts have no HTTP status. Normalize them here so the proxy
    // returns 504 instead of misreporting an upstream timeout as HTTP 500.
    if (error && typeof error === 'object' && !('status' in error)) {
      const code = String((error as { code?: unknown }).code ?? '');
      if (code === 'ECONNABORTED' || code === 'ETIMEDOUT' || /timeout/i.test(String(error))) {
        Object.assign(error, { status: 504, data: { error: 'digikala_upstream_timeout' } });
      }
    }
    if (method === 'GET') markReadFailure(vendorId);
    logDgkOpenApiAttempt({
      vendorId,
      method,
      path: normalizePath(path),
      body,
      durationMs: Date.now() - startedAt,
      error,
    });
    throw error;
  }
  const contentType = response.headers.get('content-type') || '';
  const advertisedWaitMs = await responseRateLimitWaitMs(response);
  if (method === 'GET') {
    if (retryableReadStatus(response.status)) markReadFailure(vendorId);
    else if (response.ok) markReadSuccess(vendorId);
  }
  if (method === 'GET' && advertisedWaitMs > 0) {
    readCooldownUntil.set(vendorId, Date.now() + Math.min(120_000, advertisedWaitMs));
  }

  if (raw && response.ok) {
    const rawResponse = await readDgkResponseForLog(response, contentType);
    logDgkOpenApiAttempt({
      vendorId,
      method,
      path: normalizePath(path),
      body,
      status: response.status,
      response: rawResponse,
      durationMs: Date.now() - startedAt,
    });
    return {
      data: undefined as T,
      status: response.status,
      contentType,
      response,
    };
  }

  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text();

  logDgkOpenApiAttempt({
    vendorId,
    method,
    path: normalizePath(path),
    body,
    status: response.status,
    response: data,
    durationMs: Date.now() - startedAt,
  });

  if (!response.ok) {
    const detail = getDgkErrorMessage(data);
    const error = new Error(
      `Digikala OpenAPI request failed with status ${response.status}${detail ? `: ${detail}` : ''}`,
    ) as Error & {
      status?: number;
      data?: unknown;
    };
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return {
    data: data as T,
    status: response.status,
    contentType,
  };
}

/**
 * Digikala rate limits are shared by the seller account, not by the browser
 * tab or the caller. Queue reads per seller and coalesce identical in-flight
 * reads so the admin panel and background sync cannot create a 429 burst.
 */
export async function dgkOpenApiRequest<T = unknown>(args: {
  vendorId: string;
  method: DgkOpenApiMethod;
  path: string | string[];
  searchParams?: URLSearchParams;
  body?: unknown;
  bodyType?: 'json' | 'formData';
  raw?: boolean;
}): Promise<{ data: T; status: number; contentType: string; response?: Response }> {
  if (args.method !== 'GET') return requestDgkOpenApi<T>(args);

  const url = buildDgkOpenApiUrl(args.path, args.searchParams).toString();
  const key = `${args.vendorId}:${url}`;
  if (!args.raw) {
    const cached = completedReads.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      recordDgkReadMetric(args.vendorId, { cacheHits: 1 });
      return cached.value as any;
    }
    if (cached) completedReads.delete(key);
  }
  const existing = inFlightReads.get(key) as
    | Promise<{ data: T; status: number; contentType: string; response?: Response }>
    | undefined;
  if (existing) {
    recordDgkReadMetric(args.vendorId, { coalesced: 1 });
    return existing;
  }

  recordDgkReadMetric(args.vendorId, { queued: 1 });
  const queuedAt = Date.now();
  const previous = readTails.get(args.vendorId) ?? Promise.resolve();
  const queued = previous
    .catch(() => undefined)
    .then(async () => {
      recordDgkReadMetric(args.vendorId, { queueWaitMs: Date.now() - queuedAt });
      const cooldown = Math.max(0, (readCooldownUntil.get(args.vendorId) ?? 0) - Date.now());
      const readGap =
        normalizePath(args.path) === 'variants' ? DGK_VARIANTS_READ_GAP_MS : DGK_READ_GAP_MS;
      await new Promise((resolve) => setTimeout(resolve, Math.max(readGap, cooldown)));
      assertReadCircuitClosed(args.vendorId);
      return requestDgkOpenApi<T>(args);
    });
  const tail = queued.then(
    () => undefined,
    () => undefined,
  );
  readTails.set(args.vendorId, tail);
  inFlightReads.set(key, queued);
  void queued
    .then((value) => {
      if (!args.raw && DGK_READ_CACHE_MS > 0) {
        completedReads.set(key, { expiresAt: Date.now() + DGK_READ_CACHE_MS, value });
      }
      return value;
    })
    .finally(() => {
      if (inFlightReads.get(key) === queued) inFlightReads.delete(key);
      if (readTails.get(args.vendorId) === tail) readTails.delete(args.vendorId);
    })
    .catch(() => undefined);
  return queued;
}
