/**
 * پادیرا's deployment ran for a long time without SITE_SETTINGS_KEY, so its
 * settings documents — and every lookup — used the implicit 'default'. The
 * multi-site migration names it explicitly as 'ghalb-dovom', which would strand a
 * server that has not received the env var yet: settings lookups would miss (no
 * app name, logo or config) and the catalog filter would match nothing (an empty
 * storefront). Normalizing the legacy value here makes every consumer — settings,
 * SEO and catalog scoping — agree regardless of the rollout order.
 */
const LEGACY_KEY_ALIASES: Record<string, string> = {
  default: 'ghalb-dovom',
};

export function getSiteSettingsKey() {
  const raw = process.env.SITE_SETTINGS_KEY?.trim() || 'default';
  return LEGACY_KEY_ALIASES[raw] ?? raw;
}
