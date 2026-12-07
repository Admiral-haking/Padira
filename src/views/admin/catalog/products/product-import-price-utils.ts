import { SITE_KEYS } from '@/services/settings/siteScope';
import { resolveImportedSiteKey } from '@/services/digikala/product-import-pricing';

export {
  buildImportedSitePricesFromRows,
  resolveImportedSiteKey,
} from '@/services/digikala/product-import-pricing';

/** Materialize imported marketplace pricing for every configured storefront. */
export function buildImportedSitePrices(
  variant: { sitePrices?: unknown },
  fallbackAmount: number,
): Record<string, number> {
  const prices: Record<string, number> = {};
  const raw = variant.sitePrices;
  const entries = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.entries(raw as Record<string, unknown>).map(([site, amount]) => ({ site, amount }))
      : [];

  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const rawSite = String((entry as { site?: unknown }).site ?? '').trim();
    const site = resolveImportedSiteKey(rawSite) ?? rawSite;
    const amount = Number((entry as { amount?: unknown }).amount);
    if (site && Number.isFinite(amount) && amount > 0) prices[site] = amount;
  }

  const fallback = Number(fallbackAmount);
  if (Number.isFinite(fallback) && fallback > 0) {
    prices[SITE_KEYS.ghalbDovom] ??= fallback;
    prices[SITE_KEYS.sarayeHamid] ??= fallback;
  }
  return prices;
}
