import { Get } from '@/services/http/client';

type FilteredVariantIdsResponse = {
  ids?: unknown;
};

export async function fetchFilteredVariantIds(
  query: string,
  committedFilters: string,
): Promise<string[]> {
  const params = new URLSearchParams({ q: query, idsOnly: 'true', limit: '10000' });
  if (committedFilters) {
    new URLSearchParams(committedFilters).forEach((value, key) => params.set(key, value));
  }

  const result = (await Get(`/api/admin/catalog/variants?${params.toString()}`)) as
    | FilteredVariantIdsResponse
    | undefined;
  return Array.from(
    new Set(
      Array.isArray(result?.ids)
        ? result.ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        : [],
    ),
  );
}
