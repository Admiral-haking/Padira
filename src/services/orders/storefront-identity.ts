import { SITE_KEYS, normalizeSiteKey } from '@/services/settings/siteScope';

export function storefrontLabel(siteKey?: string | null): string {
  const key = siteKey ? normalizeSiteKey(siteKey.trim()) : '';
  if (key === SITE_KEYS.ghalbDovom) return 'پادیرا';
  if (key === SITE_KEYS.sarayeHamid) return 'پادیرا';
  return 'فروشگاه نامشخص';
}
