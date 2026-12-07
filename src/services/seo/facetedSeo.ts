export type QueryValue = string | string[] | undefined;
export type QueryParams = Record<string, QueryValue>;

function firstValue(value: QueryValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function normalizePageParam(value: QueryValue): number {
  const raw = firstValue(value);
  const parsed = raw ? Number(raw) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed <= 1) return 1;
  return Math.floor(parsed);
}

function hasNonEmptyValue(value: QueryValue): boolean {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.some((entry) => `${entry}`.trim().length > 0);
}

function isAllowedStoreIndexParam(key: string, value: QueryValue): boolean {
  if (key === 'page') return true;
  if (key === 'add') return false;
  return false;
}

export function hasIndexBlockingStoreParams(searchParams: QueryParams): boolean {
  return Object.entries(searchParams).some(([key, value]) => {
    if (!hasNonEmptyValue(value)) return false;
    return !isAllowedStoreIndexParam(key, value);
  });
}

export function buildStoreCanonical(
  path: string,
  searchParams: QueryParams,
): { canonical: string; noindex: boolean } {
  const base = path.startsWith('/store') ? path : `/store/${path.replace(/^\/+/, '')}`;
  const page = normalizePageParam(searchParams.page);
  const noindex = hasIndexBlockingStoreParams(searchParams);
  if (noindex || page <= 1) return { canonical: base, noindex };
  return { canonical: `${base}?page=${page}`, noindex };
}

export function buildSearchCanonical(): { canonical: string; noindex: boolean } {
  return { canonical: '/search', noindex: true };
}
