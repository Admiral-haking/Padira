export type RawSearchParams = Record<string, string | string[] | undefined>;

/** URL keys for the numeric/boolean listing filters. */
export const PRICE_MIN_PARAM = 'price_min';
export const PRICE_MAX_PARAM = 'price_max';
export const ON_SALE_PARAM = 'on_sale';

function singleRaw(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  const trimmed = `${first ?? ''}`.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Parses a toman price bound off the query string.
 *
 * Returns undefined for anything that is not a finite, non-negative number so a
 * hand-edited `?price_min=abc` degrades to "no bound" instead of poisoning the
 * aggregation with NaN.
 */
export function parsePriceBound(value: string | string[] | undefined): number | undefined {
  const raw = singleRaw(value);
  if (raw === undefined) return undefined;
  const parsed = Number(raw.replace(/[,٬\s]/g, ''));
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return Math.floor(parsed);
}

export type PriceRangeFilter = { min?: number; max?: number };

/**
 * Reads both bounds and drops an inverted range (min > max), which would match
 * nothing and read as "the filter is broken" rather than "no results".
 */
export function parsePriceRange(searchParams: RawSearchParams): PriceRangeFilter {
  const min = parsePriceBound(searchParams[PRICE_MIN_PARAM]);
  const max = parsePriceBound(searchParams[PRICE_MAX_PARAM]);
  if (min !== undefined && max !== undefined && min > max) return {};
  return { min, max };
}

export function parseOnSale(searchParams: RawSearchParams): boolean {
  return singleRaw(searchParams[ON_SALE_PARAM]) === '1';
}
