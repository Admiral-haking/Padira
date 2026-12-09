import { PADIRA_BRAND } from '@/config/padira';
import { siteLabel } from '@/catalog/site-labels';
import { loadSiteInfo } from '@/lib/cache';
import { currentSiteKey } from './siteScope';

const LEGACY_STORE_NAME_PLACEHOLDERS = new Set([
  'برند شما',
  'قلب دوم',
  'قلب دوم شاپ',
  'ghalb-dovom',
]);

/**
 * The storefront's own display name.
 *
 * پادیرا and پادیرا run the SAME codebase, so any brand written directly into
 * a component appears on both — which is how پادیرا ended up greeting its admins
 * with "پادیرا" on the dashboard and naming the other store in the meta
 * description of every product page.
 *
 * Resolution order: the operator-configured `appName`, then the label for the site
 * key this process serves. The final fallback is generic on purpose — a wrong
 * brand is worse than no brand.
 */
export async function resolveStoreName(): Promise<string> {
  const info = await loadSiteInfo();
  const configured = info?.appName?.trim();
  if (configured && !LEGACY_STORE_NAME_PLACEHOLDERS.has(configured)) return configured;

  const fromKey = siteLabel(currentSiteKey()).trim();
  // `siteLabel` echoes the key back when it does not recognise it, which would
  // print "ghalb-dovom" at a customer. Only use it when it really mapped.
  if (fromKey && fromKey !== currentSiteKey()) return fromKey;

  return PADIRA_BRAND;
}
