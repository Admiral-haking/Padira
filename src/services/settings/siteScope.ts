import { getSiteSettingsKey } from './settingsKey';

/**
 * Multi-site catalog scoping.
 *
 * One shared database backs several storefronts, each identified by its
 * `SITE_SETTINGS_KEY` (see {@link getSiteSettingsKey}). A catalog item (product or
 * category) carries a `sites: string[]` listing the site keys it is visible on.
 *
 * Sites form a superset hierarchy: `saraye-hamid` is the comprehensive store and
 * contains everything `ghalb-dovom` (a sub-store physically inside the پادیرا
 * mall) sells, plus its own exclusive items. So an item created on `ghalb-dovom`
 * belongs to BOTH sites, while an item created on `saraye-hamid` stays exclusive
 * to it.
 */

export const SITE_KEYS = {
  ghalbDovom: 'ghalb-dovom',
  sarayeHamid: 'saraye-hamid',
} as const;

/**
 * Which sites a brand-new item created on `siteKey` should belong to. Encodes the
 * superset rule: children propagate up to their ancestor sites, the top stays put.
 */
const SITE_MEMBERSHIP: Record<string, string[]> = {
  [SITE_KEYS.ghalbDovom]: [SITE_KEYS.ghalbDovom, SITE_KEYS.sarayeHamid],
  [SITE_KEYS.sarayeHamid]: [SITE_KEYS.sarayeHamid],
  // Legacy key of ghalb-dovom before it was named explicitly — same membership.
  default: [SITE_KEYS.ghalbDovom, SITE_KEYS.sarayeHamid],
};

/**
 * Map پادیرا's historical implicit key onto its explicit one. Its deployment ran
 * without SITE_SETTINGS_KEY for a long time, so `getSiteSettingsKey()` yields
 * 'default' there. Once the backfill tags every item with real site keys, an
 * un-normalized 'default' would match nothing — and since no item is
 * missing/empty either, the whole storefront would render EMPTY. Normalizing here
 * makes the rollout order (env var vs. migration vs. deploy) irrelevant.
 */
export function normalizeSiteKey(siteKey: string): string {
  return siteKey === 'default' ? SITE_KEYS.ghalbDovom : siteKey;
}

/** The site key the current process serves. */
export function currentSiteKey(): string {
  return normalizeSiteKey(getSiteSettingsKey());
}

/**
 * Mongo filter fragment restricting catalog reads to items visible on the current
 * site. Visible when `sites` contains the key, OR the field is absent/empty — so
 * legacy or not-yet-migrated docs stay visible everywhere and nothing silently
 * disappears between deploying this code and running the backfill migration.
 */
export function siteVisibilityFilter(siteKey: string = currentSiteKey()) {
  const key = normalizeSiteKey(siteKey);
  return {
    $or: [{ sites: key }, { sites: { $exists: false } }, { sites: { $size: 0 } }],
  };
}

/** Sites a new item created on `siteKey` should default to. */
export function defaultSitesForNewItem(siteKey: string = currentSiteKey()): string[] {
  const key = normalizeSiteKey(siteKey);
  return SITE_MEMBERSHIP[key] ?? [key];
}

/**
 * Wrap an existing Mongo filter so it is additionally restricted to the current
 * site. Uses `$and` so it never collides with an `$or`/`$and` already in `filter`.
 *
 *   CategoryModel.find(scopedToSite({ parentId: null, isActive: true }))
 */
export function scopedToSite<T extends Record<string, unknown>>(
  filter: T,
  siteKey: string = currentSiteKey(),
): { $and: [T, ReturnType<typeof siteVisibilityFilter>] } {
  return { $and: [filter, siteVisibilityFilter(siteKey)] };
}

/**
 * Filter for records owned by one storefront (campaigns, pages and artwork).
 *
 * Ownership is intentionally strict. Treating a missing key as visible on every
 * storefront leaked legacy content from پادیرا into پادیرا. Legacy records
 * are assigned explicitly by the content-site backfill instead.
 */
export function siteRecordVisibilityFilter(siteKey: string = currentSiteKey()) {
  const key = normalizeSiteKey(siteKey);
  return { siteKey: key };
}

/** Add storefront ownership to a query without overwriting its existing `$or`. */
export function scopedSiteRecord<T extends Record<string, unknown>>(
  filter: T,
  siteKey: string = currentSiteKey(),
): { $and: [T, ReturnType<typeof siteRecordVisibilityFilter>] } {
  return { $and: [filter, siteRecordVisibilityFilter(siteKey)] };
}
