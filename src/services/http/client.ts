import axios, { AxiosRequestConfig, AxiosInstance } from 'axios';

// Shared HTTP layer backed by axios. The exported Get/POST/PATCH/PUT/DELETE API is preserved so the
// ~60 call sites keep working unchanged: callers still pass a RequestInit-like
// `init` ({ method, headers, body: JSON string }) and receive parsed data.

function buildClient(): AxiosInstance {
  const config: AxiosRequestConfig = {
    // We handle non-2xx ourselves so callers can inspect upstream error bodies.
    validateStatus: () => true,
    // Bodies arrive pre-stringified from POST/PATCH/PUT below; don't re-encode.
    transformRequest: [(data) => data],
    // Keep raw text; we decide json-vs-text using the content-type header.
    transformResponse: [(data) => data],
  };

  if (typeof window === 'undefined') {
    const proxyUrl = process.env.HTTP_PROXY || process.env.http_proxy || '';
    if (proxyUrl) {
      try {
        const u = new URL(proxyUrl);
        config.proxy = {
          host: u.hostname,
          port: Number(u.port) || (u.protocol === 'https:' ? 443 : 80),
          protocol: u.protocol.replace(':', ''),
          ...(u.username ? { auth: { username: u.username, password: u.password } } : {}),
        };
        console.log('[HttpClient] Using proxy:', proxyUrl);
      } catch (e) {
        console.warn('[HttpClient] Invalid HTTP_PROXY, ignoring:', e);
      }
    }
  }

  return axios.create(config);
}

const client = buildClient();

class HttpError extends Error {
  status: number = 500;
  data: string | Record<string, any> = {};
  retryAfterMs?: number;
  upstreamCode?: string;
  constructor(message: string) {
    super(message);
  }
}

const MAX_RETRIES = 10;
// Connect timeouts (host unreachable) get their OWN, much smaller cap. With the
// general MAX_RETRIES of 10 and a 10s connect timeout, a single dead marketplace
// host stalled a request for 10 × (10s + 3s) ≈ 130s — fanned out over many
// variants × services in the inventory-comparison sync that hung for minutes and
// always surfaced as «ناموفق». Fail fast instead so the working services still
// report and the real error is visible.
const MAX_CONNECT_RETRIES = 2;
const RETRIES_DELAY = 1e3 * 3;
// These statuses represent transient transport/upstream pressure. Validation,
// permission, mapping, and conflict errors must surface immediately.
// These statuses indicate temporary upstream pressure or an incomplete
// gateway response. Keep validation, auth, mapping, and conflict errors
// terminal so a retry cannot repeat a bad mutation.
const RETRIES_STATUS = [408, 425, 429, 500, 502, 503, 504];
const RATE_LIMIT_RETRY_DELAY = 2e3;

function requestId() {
  const uuid = globalThis.crypto?.randomUUID;
  if (typeof uuid === 'function') return uuid.call(globalThis.crypto);
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const SENSITIVE_KEYS = /token|secret|password|authorization|cookie|api[-_]?key/i;

function safeLogValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[MaxDepth]';
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.slice(0, 1500);
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => safeLogValue(item, depth + 1));
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .slice(0, 50)
        .map(([key, item]) => [
          key,
          SENSITIVE_KEYS.test(key) ? '[REDACTED]' : safeLogValue(item, depth + 1),
        ]),
    );
  }
  return String(value).slice(0, 1500);
}

function platformForUrl(input: string): string {
  try {
    const host = new URL(input).hostname.toLowerCase();
    if (host.includes('digikala')) return 'digikala';
    if (host.includes('snapp')) return 'snapp';
    if (host.includes('basalam')) return 'basalaam';
    if (host.includes('holoo')) return 'holoo';
    return host;
  } catch {
    return 'unknown';
  }
}

function upstreamMessage(status: number | undefined, response: unknown): string {
  if (status === 429) return 'marketplace rate limit (429)';
  if (response && typeof response === 'object') {
    const body = response as Record<string, any>;
    const nested = body.errors ?? body.data?.errors ?? body.error?.message;
    const detail =
      typeof nested === 'string'
        ? nested
        : Array.isArray(nested)
          ? nested.join(' — ')
          : nested && typeof nested === 'object'
            ? Object.values(nested).flat().join(' — ')
            : (body.message ?? body.detail ?? body.error);
    if (detail) return String(detail).replace(/\s+/g, ' ').slice(0, 500);
  }
  return `marketplace request ${status ?? 'transport_error'}`;
}

function logMarketplaceAttempt(input: {
  requestId: string;
  url: string;
  method: string;
  attempt: number;
  durationMs: number;
  status?: number;
  response?: unknown;
  requestBody?: unknown;
  error?: unknown;
}) {
  // This HTTP client is also imported by browser components. Never pull the
  // Mongo-backed observability module into the client bundle.
  if (typeof window !== 'undefined') return;
  const status = input.status;
  void import('@/observability/error-log').then(({ logErrorLater }) => {
    logErrorLater({
      level: status && status >= 200 && status < 300 && !input.error ? 'info' : 'error',
      category: 'marketplace',
      source: 'marketplace.http.request',
      message: input.error
        ? input.error instanceof Error
          ? input.error.message
          : String(input.error)
        : upstreamMessage(status, input.response),
      statusCode: status,
      route: (() => {
        try {
          return new URL(input.url).pathname;
        } catch {
          return input.url.slice(0, 300);
        }
      })(),
      method: input.method,
      error: input.error,
      metadata: {
        requestId: input.requestId,
        platform: platformForUrl(input.url),
        attempt: input.attempt,
        durationMs: input.durationMs,
        requestBody: safeLogValue(input.requestBody),
        responseBody: safeLogValue(input.response),
      },
    });
  });
}

export default async function httpRequest<T = any>(
  input: string,
  init: RequestInit = {},
  retries = 0,
  rateDelay = RATE_LIMIT_RETRY_DELAY,
) {
  const isLastTry = retries >= MAX_RETRIES;
  const currentRequestId = requestId();
  const startedAt = Date.now();
  const method = String(init.method || 'GET').toUpperCase();
  let requestBody: unknown = init.body;
  if (typeof init.body === 'string') {
    try {
      requestBody = JSON.parse(init.body);
    } catch {
      requestBody = init.body.slice(0, 1500);
    }
  }

  try {
    const response = await client.request({
      url: input,
      method: (init.method as AxiosRequestConfig['method']) || 'GET',
      headers: (init.headers as Record<string, string>) || {},
      data: init.body ?? undefined,
    });

    let data: any;
    const contentType = String(response.headers['content-type'] || '');
    const raw = response.data;

    if (contentType.includes('application/json')) {
      try {
        data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch {}
    } else {
      data = typeof raw === 'string' ? raw : JSON.stringify(raw);
    }

    if (response.status < 200 || response.status >= 300) {
      logMarketplaceAttempt({
        requestId: currentRequestId,
        url: input,
        method,
        attempt: retries + 1,
        durationMs: Date.now() - startedAt,
        status: response.status,
        response: data,
        requestBody,
      });
      const retryError = RETRIES_STATUS.find((x) => x === response.status);

      if (retryError && !isLastTry) {
        const retryAfterHeader = Number(response.headers['retry-after']);
        const retryAfterMs =
          Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
            ? retryAfterHeader * 1000
            : undefined;
        const delay =
          retryError === 429 || retryError === 408 || retryError === 425
            ? Math.min(30_000, retryAfterMs ?? rateDelay)
            : Math.min(15_000, RETRIES_DELAY * Math.max(1, retries + 1));
        await new Promise((res) => setTimeout(res, delay));
        return httpRequest<T>(input, init, retries + 1, rateDelay * 2);
      }

      const detail =
        typeof data === 'string'
          ? data.replace(/\s+/g, ' ').trim().slice(0, 300)
          : data && typeof data === 'object'
            ? String(
                (data as any).message ??
                  (data as any).error ??
                  (data as any).detail ??
                  (data as any).errors?.message ??
                  '',
              )
                .trim()
                .slice(0, 300)
            : '';
      const error = new HttpError(
        `Request Failed With Status ${response.status}${detail ? `: ${detail}` : ''}`,
      );

      error.status = response.status;

      error.data = data as any;
      const retryAfter = Number(response.headers['retry-after']);
      error.retryAfterMs =
        Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : undefined;
      if (data && typeof data === 'object') {
        const upstreamCode =
          (data as any).code ?? (data as any).error_code ?? (data as any).errorCode;
        if (upstreamCode !== undefined) error.upstreamCode = String(upstreamCode);
      }

      throw error;
    }

    logMarketplaceAttempt({
      requestId: currentRequestId,
      url: input,
      method,
      attempt: retries + 1,
      durationMs: Date.now() - startedAt,
      status: response.status,
      response: data,
      requestBody,
    });

    return data as T;
  } catch (err: any) {
    if (err instanceof HttpError) throw err;

    const errorCode = err?.cause?.code || err?.code;

    logMarketplaceAttempt({
      requestId: currentRequestId,
      url: input,
      method,
      attempt: retries + 1,
      durationMs: Date.now() - startedAt,
      requestBody,
      error: err,
    });

    // Note: don't dump err.data here — for non-JSON failures (e.g. an
    // upstream Tomcat 404 HTML page) it floods the logs on every retry.
    // Callers already record failures via logErrorLater.
    if (
      (errorCode === 'UND_ERR_CONNECT_TIMEOUT' ||
        errorCode === 'ECONNABORTED' ||
        errorCode === 'ETIMEDOUT' ||
        errorCode === 'ECONNREFUSED' ||
        errorCode === 'EAI_AGAIN' ||
        errorCode === 'ENOTFOUND' ||
        errorCode === 'EHOSTUNREACH' ||
        errorCode === 'ENETUNREACH') &&
      retries < MAX_CONNECT_RETRIES
    ) {
      console.log('time out is trigged, retrying after ', RETRIES_DELAY / 1e3, 'sec');
      await new Promise((res) => setTimeout(res, RETRIES_DELAY));
      return httpRequest<T>(input, init, retries + 1);
    }
    throw err;
  }
}

export function Get<T = any>(input: string, headers: HeadersInit = {}) {
  return httpRequest<T>(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },

    method: 'GET',
  });
}
export function DELETE<T = any>(
  input: string,
  headers: HeadersInit = {},
  body?: Record<string, any>,
) {
  return httpRequest<T>(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'DELETE',
    body: JSON.stringify(body || {}),
  });
}

export function POST<T = any>(input: string, body: Record<string, any>, headers: HeadersInit = {}) {
  return httpRequest<T>(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'POST',
    body: JSON.stringify(body),
  });
}
export function PATCH<T = any>(
  input: string,
  body: Record<string, any>,
  headers: HeadersInit = {},
) {
  return httpRequest<T>(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function PUT<T = any>(input: string, body: Record<string, any>, headers: HeadersInit = {}) {
  return httpRequest<T>(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'PUT',
    body: JSON.stringify(body),
  });
}
