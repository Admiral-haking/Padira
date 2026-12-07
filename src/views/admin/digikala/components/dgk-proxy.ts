'use client';

import { axiosRequest } from '@/utils/axios-request';

/**
 * Shared client for the Digikala seller Open API proxy.
 *
 * Every Digikala panel talks to Digikala through
 * `/api/digikala/open-api/<path>?vendorId=<id>`, which forwards to
 * `https://seller.digikala.com/open-api/v1/<path>`.
 *
 * The panel used to define a near-identical `callProxy` in five different
 * component files; a fix applied to one of them silently missed the others.
 * New code must use this module instead of adding another copy.
 */

export type DgkMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type DgkQueryValue = string | number | boolean | undefined | null;

export type DgkRequestOptions = {
  body?: unknown;
  query?: Record<string, DgkQueryValue>;
  signal?: AbortSignal;
};

/** Builds the proxy URL for `path`, including vendorId and any extra query. */
export function dgkProxyUrl(vendorId: string, path: string, query?: Record<string, DgkQueryValue>) {
  const clean = path.replace(/^\/+/, '');
  const params = new URLSearchParams({ vendorId });
  // The path may already carry a query string (`variants?page=1`).
  const [base, inlineQuery] = clean.split('?');
  if (inlineQuery) {
    for (const [key, value] of new URLSearchParams(inlineQuery)) params.append(key, value);
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    params.append(key, String(value));
  }
  return `/api/digikala/open-api/${base}?${params.toString()}`;
}

function errorMessage(status: number, json: unknown) {
  const payload = json as
    | { error?: unknown; message?: unknown; data?: { message?: unknown } }
    | null
    | undefined;
  const fromBody =
    (typeof payload?.error === 'string' && payload.error) ||
    (typeof payload?.data?.message === 'string' && payload.data.message) ||
    (typeof payload?.message === 'string' && payload.message);
  return fromBody || `خطای ${status}`;
}

/**
 * Performs one documented Open API call and returns the parsed envelope
 * (`{ status, data }`) exactly as Digikala returns it.
 */
export async function dgkRequest<T = any>(
  vendorId: string,
  method: DgkMethod,
  path: string,
  options: DgkRequestOptions = {},
): Promise<T> {
  const r = await axiosRequest(dgkProxyUrl(vendorId, path, options.query), {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });
  const json = await r.json().catch(() => null);
  if (!r.ok) throw new Error(errorMessage(r.status, json));
  return json as T;
}

/** Convenience wrapper for the common `GET` case. */
export function dgkGet<T = any>(vendorId: string, path: string, options: DgkRequestOptions = {}) {
  return dgkRequest<T>(vendorId, 'GET', path, options);
}

/** Digikala list payloads are nested differently per endpoint. */
export function dgkItems<T = any>(json: any): T[] {
  const data = json?.data?.data ?? json?.data ?? json;
  if (Array.isArray(data)) return data as T[];
  if (Array.isArray(data?.items)) return data.items as T[];
  if (Array.isArray(data?.data)) return data.data as T[];
  return [];
}

export function dgkPager(json: any) {
  const data = json?.data?.data ?? json?.data ?? json;
  const pager = data?.pager ?? json?.data?.pager ?? {};
  return {
    totalRows: Number(pager?.total_rows ?? 0),
    totalPages: Math.max(1, Number(pager?.total_pages ?? 1)),
    itemPerPage: Number(pager?.item_per_page ?? 0),
  };
}

/**
 * Downloads a raw Digikala file (Excel sample/export, PDF label …).
 *
 * The proxy streams the upstream body when `raw=1` is present, so the response
 * must not be parsed as JSON.
 */
export async function dgkDownload(
  vendorId: string,
  method: DgkMethod,
  path: string,
  options: DgkRequestOptions & { filename?: string } = {},
): Promise<void> {
  const r = await axiosRequest(dgkProxyUrl(vendorId, path, { ...options.query, raw: '1' }), {
    method,
    credentials: 'include',
    headers:
      options.body !== undefined
        ? { 'Content-Type': 'application/json' }
        : { Accept: 'application/octet-stream' },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  if (!r.ok) {
    const json = await r.json().catch(() => null);
    throw new Error(errorMessage(r.status, json));
  }

  const blob = await r.blob();
  const disposition = r.headers.get('content-disposition') || '';
  const named = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1];
  const filename = options.filename || (named ? decodeURIComponent(named) : 'digikala-export');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** `YYYY-MM-DD` in local time — the format Digikala date filters expect. */
export function dgkDate(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Digikala money is in Rial; the admin UI shows Toman. */
export function rialToToman(rial: number | string | null | undefined) {
  const value = Number(rial ?? 0);
  if (!Number.isFinite(value)) return 0;
  return Math.round(value / 10);
}

/** `Intl.NumberFormat` in Persian digits. */
export function faNumber(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return '۰';
  return n.toLocaleString('fa-IR');
}
