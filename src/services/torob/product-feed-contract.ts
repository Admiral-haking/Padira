import { TOROB_PAGE_SIZE } from './constants';

export type TorobProductIdCursor = {
  id: string;
  page: number;
};

export type TorobV3Request =
  | { mode: 'page_urls'; pageUrls: string[] }
  | { mode: 'page_uniques'; pageUniques: string[] }
  | { mode: 'page'; page: number; sort: 'date_added_desc' | 'date_updated_desc' }
  | { mode: 'product_id_desc'; cursor?: TorobProductIdCursor };

export class TorobV3RequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TorobV3RequestError';
  }
}

const PRODUCT_ID_PATTERN = /^[a-f\d]{24}$/i;

function invalid(message = 'Invalid request parameters'): never {
  throw new TorobV3RequestError(message);
}

function hasOwn(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function rejectUnknownKeys(body: Record<string, unknown>, allowed: readonly string[]) {
  if (Object.keys(body).some((key) => !allowed.includes(key))) invalid();
}

function parseStringArray(body: Record<string, unknown>, key: 'page_urls' | 'page_uniques') {
  const value = body[key];
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some((item) => typeof item !== 'string' || item.trim().length === 0)
  ) {
    invalid(`${key} parameter is invalid`);
  }
  return value.map((item) => item.trim());
}

export function encodeTorobProductIdCursor(id: string, page: number): string {
  if (!PRODUCT_ID_PATTERN.test(id) || !Number.isInteger(page) || page < 1) {
    invalid('cursor parameter is invalid');
  }

  return Buffer.from(JSON.stringify({ v: 1, id: id.toLowerCase(), page })).toString('base64url');
}

export function decodeTorobProductIdCursor(value: string): TorobProductIdCursor {
  if (!value.trim()) invalid('cursor parameter is invalid');

  try {
    const decoded = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as {
      v?: unknown;
      id?: unknown;
      page?: unknown;
    };
    if (
      decoded.v !== 1 ||
      typeof decoded.id !== 'string' ||
      !PRODUCT_ID_PATTERN.test(decoded.id) ||
      !Number.isInteger(decoded.page) ||
      Number(decoded.page) < 1
    ) {
      invalid('cursor parameter is invalid');
    }
    return { id: decoded.id.toLowerCase(), page: Number(decoded.page) };
  } catch (error) {
    if (error instanceof TorobV3RequestError) throw error;
    invalid('cursor parameter is invalid');
  }
}

export function parseTorobV3Request(body: unknown): TorobV3Request {
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid();
  const record = body as Record<string, unknown>;
  const hasPageUrls = hasOwn(record, 'page_urls');
  const hasPageUniques = hasOwn(record, 'page_uniques');

  if (hasPageUrls || hasPageUniques) {
    if (hasPageUrls === hasPageUniques) invalid();
    const key = hasPageUrls ? 'page_urls' : 'page_uniques';
    rejectUnknownKeys(record, [key]);
    const values = parseStringArray(record, key);
    return hasPageUrls
      ? { mode: 'page_urls', pageUrls: values }
      : { mode: 'page_uniques', pageUniques: values };
  }

  const sort = record.sort;
  if (sort === 'product_id_desc') {
    if (hasOwn(record, 'page') || hasOwn(record, 'limit') || hasOwn(record, 'size')) {
      invalid('product_id_desc cursor mode cannot include page, limit, or size');
    }
    rejectUnknownKeys(record, ['sort', 'cursor']);
    if (!hasOwn(record, 'cursor')) return { mode: 'product_id_desc', cursor: undefined };
    if (typeof record.cursor !== 'string') invalid('cursor parameter is invalid');
    return { mode: 'product_id_desc', cursor: decodeTorobProductIdCursor(record.cursor) };
  }

  if (hasOwn(record, 'page') || hasOwn(record, 'sort')) {
    rejectUnknownKeys(record, ['page', 'sort']);
    if (!hasOwn(record, 'page')) invalid('page parameter is invalid');
    if (!hasOwn(record, 'sort')) invalid('sort parameter is not provided');
    if (!Number.isInteger(record.page) || Number(record.page) < 1) {
      invalid('page parameter is invalid');
    }
    if (sort !== 'date_added_desc' && sort !== 'date_updated_desc') {
      invalid('Invalid sort parameter');
    }
    return { mode: 'page', page: Number(record.page), sort };
  }

  invalid();
}

export const TOROB_CURSOR_PAGE_SIZE = TOROB_PAGE_SIZE;
