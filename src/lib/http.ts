import { createHash } from 'crypto';
import { NextResponse } from 'next/server';

export function jsonError(status: number, message: string): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/** Standard success envelope: `{ data, meta }`. */
export function jsonOk<T>(
  data: T,
  meta?: Record<string, unknown>,
  init?: ResponseInit,
): NextResponse {
  return NextResponse.json({ data, ...(meta ? { meta } : {}) }, init);
}

/**
 * Return `payload` as JSON with a content-based ETag + short Cache-Control. If the
 * request's `If-None-Match` matches, returns 304 with no body.
 */
export function jsonWithETag(
  payload: unknown,
  ifNoneMatch: string | null,
  options: { maxAge?: number; etagSource?: unknown } = {},
): NextResponse {
  const { maxAge = 15, etagSource } = options;
  const body = JSON.stringify(payload);
  const hashInput = etagSource === undefined ? body : JSON.stringify(etagSource);
  const etag = `"${createHash('sha1').update(hashInput).digest('base64')}"`;
  const headers = {
    ETag: etag,
    'Cache-Control': `private, max-age=${maxAge}`,
  };
  if (ifNoneMatch && ifNoneMatch === etag) {
    return new NextResponse(null, { status: 304, headers });
  }
  return new NextResponse(body, {
    status: 200,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
