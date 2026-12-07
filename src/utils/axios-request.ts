import axios, { type AxiosRequestConfig } from 'axios';

type AxiosRequestInit = RequestInit & {
  next?: unknown;
  timeoutMs?: number;
};

function toUrl(input: RequestInfo | URL): string {
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return String(input);
}

function toHeaders(headers: unknown): Headers {
  const out = new Headers();
  if (!headers || typeof headers !== 'object') return out;

  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      out.set(key, value.join(', '));
    } else if (value != null) {
      out.set(key, String(value));
    }
  }

  return out;
}

/**
 * Normalise `init.headers` into the plain object axios wants, and translate the
 * fetch `cache` mode into the only lever XHR actually gives us.
 *
 * This function presents a fetch-shaped API but runs on axios, which uses XHR in
 * the browser — and XHR has no `cache` option at all. Every caller passing
 * `cache: 'no-store'` was therefore being handed the browser's cached copy: the
 * slides admin table kept showing pre-edit state for up to a minute after a
 * write, because `/api/slides` was served from the HTTP cache no matter how
 * often the list revalidated. Request headers are what make the browser
 * revalidate instead, so the flag is mapped onto them.
 *
 * An explicit `Cache-Control` from the caller always wins.
 */
function toRequestHeaders(
  headers: HeadersInit | undefined,
  cache: RequestCache | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};

  if (typeof Headers !== 'undefined' && headers instanceof Headers) {
    headers.forEach((value, key) => {
      out[key] = value;
    });
  } else if (Array.isArray(headers)) {
    for (const [key, value] of headers) out[key] = String(value);
  } else if (headers && typeof headers === 'object') {
    for (const [key, value] of Object.entries(headers)) {
      if (value != null) out[key] = String(value);
    }
  }

  const wantsFresh = cache === 'no-store' || cache === 'no-cache' || cache === 'reload';
  if (wantsFresh) {
    const has = (name: string) => Object.keys(out).some((key) => key.toLowerCase() === name);
    if (!has('cache-control')) out['Cache-Control'] = 'no-cache';
    if (!has('pragma')) out.Pragma = 'no-cache';
  }

  return out;
}

function toBody(data: unknown): BodyInit | null {
  if (data == null) return null;
  if (typeof data === 'string') return data;
  if (data instanceof Blob) return data;
  if (data instanceof FormData) return data;
  if (data instanceof URLSearchParams) return data;
  if (data instanceof ArrayBuffer) return data;
  if (ArrayBuffer.isView(data)) {
    const view = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const copy = new ArrayBuffer(view.byteLength);
    new Uint8Array(copy).set(view);
    return copy;
  }
  return JSON.stringify(data);
}

export async function axiosRequest(
  input: RequestInfo | URL,
  init: AxiosRequestInit = {},
): Promise<Response> {
  const response = await axios.request({
    url: toUrl(input),
    method: (init.method as AxiosRequestConfig['method']) || 'GET',
    headers: toRequestHeaders(init.headers, init.cache) as AxiosRequestConfig['headers'],
    data: init.body,
    signal: init.signal ?? undefined,
    timeout: init.timeoutMs ?? 30_000,
    withCredentials: init.credentials === 'include' || init.credentials === 'same-origin',
    responseType: 'arraybuffer',
    validateStatus: () => true,
    transformResponse: [(data) => data],
  });

  const body = response.status === 204 || response.status === 304 ? null : toBody(response.data);

  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: toHeaders(response.headers),
  });
}

/**
 * Parse a Response body as JSON without ever throwing the cryptic
 * "Unexpected token '<' ... is not valid JSON" — which happens whenever an
 * endpoint returns an HTML error page (404/500/502, an auth redirect, an Nginx
 * error) instead of JSON. Reads the body once as text, then:
 *   - empty body            → {} (or { error } when the status is an error)
 *   - valid JSON            → the parsed value
 *   - non-JSON (HTML/text)  → { error: <readable message + status> }
 *
 * Callers can therefore always rely on getting an object and checking `.error`,
 * instead of crashing the panel on a transient gateway/login response.
 */
export async function safeJson<T = any>(response: Response): Promise<T & { error?: string }> {
  const text = await response.text().catch(() => '');
  const trimmed = text.trim();

  if (!trimmed) {
    return (response.ok ? {} : { error: `خطای سرور (کد ${response.status})` }) as T & {
      error?: string;
    };
  }

  // An HTML body is always an error page, never a valid API payload.
  const looksHtml = trimmed.startsWith('<');
  if (!looksHtml) {
    try {
      return JSON.parse(trimmed) as T & { error?: string };
    } catch {
      /* fall through to the readable-error path below */
    }
  }

  const reason =
    response.status === 401 || response.status === 403
      ? 'دسترسی شما منقضی شده است؛ دوباره وارد شوید.'
      : response.status === 404
        ? 'این سرویس در دسترس نیست (۴۰۴).'
        : response.status >= 500
          ? `سرور پاسخ معتبر نداد (کد ${response.status}).`
          : `پاسخ سرور قابل پردازش نبود (کد ${response.status}).`;
  return { error: reason } as T & { error?: string };
}

/**
 * Convenience: issue a request and parse it with `safeJson` in one call.
 *
 * IMPORTANT: this resolves for 4xx and 5xx too — `axiosRequest` sets
 * `validateStatus: () => true`, and `safeJson` happily parses an error body. A
 * caller that only wraps this in try/catch will therefore treat a rejected write
 * as a success. Always check the returned `error` field; use `readableApiError`
 * to turn it into something showable.
 */
export async function requestJson<T = any>(
  input: RequestInfo | URL,
  init: AxiosRequestInit = {},
): Promise<T & { error?: string }> {
  const response = await axiosRequest(input, init);
  return safeJson<T>(response);
}

/**
 * A showable sentence out of whatever an API put in `error`.
 *
 * Routes reject with either a plain string or, for a Zod failure, a nested
 * `{ formErrors, fieldErrors }` object. Rendering the latter directly prints
 * "[object Object]" at the user, which is how a "message too long" rejection
 * reached a shop as no feedback at all.
 */
export function readableApiError(error: unknown, fallback = 'درخواست ناموفق بود.'): string | null {
  if (!error) return null;
  if (typeof error === 'string') return error;
  if (typeof error === 'object') {
    const flattened = error as {
      message?: unknown;
      error?: unknown;
      formErrors?: string[];
      fieldErrors?: Record<string, string[] | undefined>;
    };
    const fieldMessages = Object.values(flattened.fieldErrors ?? {})
      .flatMap((messages) => messages ?? [])
      .filter(Boolean);
    const all = [...(flattened.formErrors ?? []), ...fieldMessages].filter(Boolean);
    if (all.length) return all.join(' • ');
    if (typeof flattened.message === 'string' && flattened.message.trim()) {
      return flattened.message.trim();
    }
    if (flattened.error && flattened.error !== error) {
      const nested = readableApiError(flattened.error, '');
      if (nested) return nested;
    }
  }
  return fallback;
}
