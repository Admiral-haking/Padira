import { currentSiteKey, SITE_KEYS } from '@/services/settings/siteScope';

/**
 * Automatic Snapp writes are deliberately disabled. Provider state must never
 * be treated as a source that can silently overwrite the local catalog; only an
 * explicit admin mutation may call the direct Snapp mutation services.
 */
export function isSnappAutomaticSyncEnabled(): boolean {
  return false;
}

/** Direct mutation permission used by explicit admin flows. */
export function isSnappAdminMutationAllowed(): boolean {
  if (currentSiteKey() === SITE_KEYS.sarayeHamid) return false;
  return process.env.MARKETPLACE_INTEGRATIONS_ENABLED?.trim().toLowerCase() !== 'false';
}
