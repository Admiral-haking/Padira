import httpRequest from '@/services/http/client';

import { getHolooConfig } from '@/holoo/constants/config';
import {
  holooError,
  isHolooError,
  HolooError,
  HOLOO_INVALID_TOKEN_CODE,
} from '@/holoo/constants/errors';
import { latinizeHolooPayload } from '@/holoo/utils/digits';
import type { HolooSuccess } from '@/holoo/types';
import { getHolooToken, holooLogin } from './auth';
import { isPadiraSystemDisabled, padiraDisabledSystemMessage } from '@/config/padira';

type QueryValue = string | number | boolean | undefined | null;

type HolooRequestOptions = {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  query?: Record<string, QueryValue>;
  body?: unknown;
  /** Internal — set to false to prevent a second re-login retry loop. */
  retryAuth?: boolean;
};

function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): string {
  let url = `${baseUrl}${path}`;
  if (query) {
    const search = Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');
    if (search) url += `?${search}`;
  }
  return url;
}

/** Holoo returns the token already prefixed with "Bearer "; normalise either way. */
function authHeader(token: string): string {
  return /^bearer\s/i.test(token) ? token : `Bearer ${token}`;
}

/**
 * Inspect a Holoo response body for an embedded logical error. Holoo replies
 * with HTTP 200 even on validation failures, encoding the problem in the body,
 * so every response is screened here. Returns `null` when the body looks fine.
 */
function extractBodyError(data: unknown): { code?: string; message?: string } | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, any>;

  // Login envelope.
  if (record.Login && record.Login.State !== 'True') {
    return { code: record.Login.ErrorCode, message: record.Login.Error };
  }

  // Some endpoints nest the failure under an `Error` object.
  const errObj = record.Error;
  if (errObj && typeof errObj === 'object') {
    return { code: errObj.ErrorCode ?? errObj.Code, message: errObj.Error ?? errObj.Message };
  }

  // Create endpoints reject a document under `Failure`, alongside a `Header`
  // and no `Success`. Missing this branch is what made a rejected invoice look
  // like a malformed success: the body passed the error screen untouched and
  // callers read `.ErpCode` off an undefined `Success`.
  const failure = record.Failure;
  if (failure && typeof failure === 'object') {
    return {
      code: failure.ErrorCode ?? failure.Code,
      message: failure.Error ?? failure.Message,
    };
  }

  // Flat error code at the top level (no Success payload).
  if ((record.ErrorCode || record.errorcode) && record.Success === undefined) {
    return {
      code: record.ErrorCode ?? record.errorcode,
      message: record.Error ?? record.error ?? record.Message,
    };
  }

  return null;
}

/**
 * Whether a failure means "the cached token is no longer accepted".
 *
 * Holoo does NOT answer an expired token with HTTP 401: it replies normally and
 * puts error code 2 ("Invalid Token") in the body, which `extractBodyError`
 * turns into a HolooError carrying the class default status of 502. Matching on
 * 401 alone therefore never fired, so a dead token stayed cached forever and
 * every document failed until a human opened the admin page (which logs in
 * again as a side effect of its status probe).
 */
function isExpiredTokenError(err: any): boolean {
  if (err?.status === 401) return true;
  const code = String(err?.holooCode ?? err?.data?.ErrorCode ?? err?.data?.errorcode ?? '');
  if (code === HOLOO_INVALID_TOKEN_CODE) return true;
  return /invalid\s*token/i.test(String(err?.message ?? ''));
}

/** Turn a thrown HTTP client value into a HolooError. */
function normalizeError(err: any): HolooError {
  if (isHolooError(err)) return err;
  const status = err?.status ?? 500;
  const data = err?.data;
  const embedded = extractBodyError(data);
  if (embedded) {
    return holooError(embedded.code, embedded.message, { status, data });
  }
  const message =
    (data && typeof data === 'object' && (data.Error || data.message)) ||
    err?.message ||
    'ارتباط با وب سرویس هلو ناموفق بود';
  return holooError(null, String(message), { status, data });
}

/**
 * Core authenticated request to the Holoo web service. Acquires a cached token,
 * screens the response body for Holoo's in-band errors, and transparently
 * re-logs-in once when the token is rejected (HTTP 401 *or* Holoo's in-band
 * "Invalid Token", which is how it actually reports an expired token).
 */
export async function holooRequest<T = any>(opts: HolooRequestOptions): Promise<T> {
  if (isPadiraSystemDisabled('holoo')) {
    throw holooError(null, padiraDisabledSystemMessage('holoo'), { status: 503 });
  }
  const { baseUrl } = getHolooConfig();
  const token = await getHolooToken();
  const url = buildUrl(baseUrl, opts.path, opts.query);

  try {
    const data = await httpRequest<any>(url, {
      method: opts.method,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Accept: 'application/json',
        Authorization: authHeader(token),
      },
      // Latinize digits so Holoo (which renders Persian digits as "؟") shows
      // numbers correctly; Persian letters and the Shamsi calendar are kept.
      body: opts.body !== undefined ? JSON.stringify(latinizeHolooPayload(opts.body)) : undefined,
    });

    const embedded = extractBodyError(data);
    if (embedded) {
      throw holooError(embedded.code, embedded.message, { data });
    }

    return data as T;
  } catch (err: any) {
    if (isExpiredTokenError(err) && opts.retryAuth !== false) {
      // Token expired — force a fresh login and retry exactly once. holooLogin
      // overwrites the cached token, and getHolooToken reads it straight from
      // Mongo, so the retry below picks the new one up.
      await holooLogin();
      return holooRequest<T>({ ...opts, retryAuth: false });
    }
    throw normalizeError(err);
  }
}

/**
 * Unwrap the `Success` envelope every Holoo *create* endpoint answers with.
 *
 * `HolooSuccess` types `Success` as always present; the service disagrees. A
 * body can arrive with no `Success` and no error this client recognises — an
 * `ErrorCode: 0` slips past `extractBodyError` because 0 is falsy — and callers,
 * which all read `.ErpCode` off the result, then die with a bare
 * "Cannot read properties of undefined (reading 'ErpCode')" that says nothing
 * about what Holoo actually replied. Fail with the payload attached so the
 * failure note and error log carry the real response.
 */
export function unwrapHolooSuccess(
  res: Partial<HolooSuccess> | null | undefined,
  context: string,
): HolooSuccess['Success'] {
  const success = res?.Success;
  if (success?.ErpCode) return success;
  throw holooError(null, `پاسخ هلو برای «${context}» فاقد ErpCode بود`, { data: res });
}
