import { toEnglishDigits } from '@/lib/jalali';

type FilterFacets = Record<string, string[]>;
type FilterRanges = Record<string, { min: string; max: string }>;

export function buildVariantFilterParams(
  facets: FilterFacets,
  ranges: FilterRanges,
  sort: string,
): string {
  const params = new URLSearchParams();

  if (facets.active?.length === 1) params.set('active', facets.active[0]);
  if (facets.stock?.length === 1) params.set('stock', facets.stock[0]);
  if (facets.discount?.length === 1) params.set('discount', facets.discount[0]);
  if (facets.stockMismatch?.length === 1) {
    params.set('stockMismatch', facets.stockMismatch[0]);
  }
  if (facets.connection?.length) params.set('connection', facets.connection.join(','));

  const normalizeNumber = (value: string) =>
    toEnglishDigits(String(value ?? '')).replace(/[^\d.-]/g, '');

  if (ranges.price?.min) params.set('priceMin', normalizeNumber(ranges.price.min));
  if (ranges.price?.max) params.set('priceMax', normalizeNumber(ranges.price.max));
  if (ranges.discount?.min) params.set('discountMin', normalizeNumber(ranges.discount.min));
  if (ranges.discount?.max) params.set('discountMax', normalizeNumber(ranges.discount.max));
  if (sort) params.set('sort', sort);

  return params.toString();
}
