import { SITE_KEYS } from '@/services/settings/siteScope';

/**
 * Storefronts an operator can price, in display order.
 *
 * Client-safe on purpose: admin components import this to render one input per
 * site, and it must not drag server-only settings code into the browser bundle.
 * Keys come from `SITE_KEYS` so they cannot drift from the scoping rules; only the
 * Persian labels live here.
 */
export const PRICEABLE_SITES = [
  { key: SITE_KEYS.ghalbDovom, label: 'پادیرا' },
  { key: SITE_KEYS.sarayeHamid, label: 'پادیرا فروشگاه دوم' },
] as const;

export type PriceableSiteKey = (typeof PRICEABLE_SITES)[number]['key'];

export function siteLabel(siteKey: string): string {
  return PRICEABLE_SITES.find((site) => site.key === siteKey)?.label ?? siteKey;
}
