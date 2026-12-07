import { IServiceType } from '@/models/settings/serviceInfo';
import VendorModel, { ensureVendorIndexes } from '@/models/settings/vendor';
import { SITE_KEYS, currentSiteKey, normalizeSiteKey } from './siteScope';

type VendorCacheEntry = {
  vendors: string[];
  expiresAt: number;
};

/**
 * Vendor ownership is a local database snapshot. The catalogue page reads it
 * frequently, so avoid an index inspection plus a Mongo query for every
 * variant-page request. Explicit writes invalidate the matching entry.
 */
export const VENDOR_SNAPSHOT_CACHE_TTL_MS = 30_000;
const vendorCache = new Map<string, VendorCacheEntry>();
const vendorReads = new Map<string, Promise<string[]>>();
const vendorCacheVersions = new Map<string, number>();
let vendorIndexesReady: Promise<void> | undefined;

export type VendorReadOptions = {
  /** Bypass process-local cache and read the authoritative Mongo snapshot. */
  fresh?: boolean;
};

function cacheKey(service: IServiceType, siteKey: string) {
  return `${service}:${siteKey}`;
}

function ensureIndexesOnce() {
  if (!vendorIndexesReady) {
    vendorIndexesReady = ensureVendorIndexes().catch((error) => {
      vendorIndexesReady = undefined;
      throw error;
    });
  }
  return vendorIndexesReady;
}

export function clearVendorCache(service?: IServiceType, siteKey?: string) {
  if (service && siteKey) {
    const key = cacheKey(service, normalizeSiteKey(siteKey));
    vendorCache.delete(key);
    // A registration can race with the initial page load. Do not let the
    // pre-write Mongo read be reused as the registration read-back.
    vendorReads.delete(key);
    vendorCacheVersions.set(key, (vendorCacheVersions.get(key) ?? 0) + 1);
    return;
  }
  vendorCache.clear();
  for (const key of new Set([
    ...vendorCacheVersions.keys(),
    ...vendorCache.keys(),
    ...vendorReads.keys(),
  ])) {
    vendorCacheVersions.set(key, (vendorCacheVersions.get(key) ?? 0) + 1);
  }
  vendorReads.clear();
}

async function readVendors(service: IServiceType, owner: string): Promise<string[]> {
  await ensureIndexesOnce();
  const item = await VendorModel.findOne({ service, siteKey: owner }).lean();

  if (item) return Array.isArray(item.vendors) ? item.vendors : [];

  // Existing global records originated in Padira. Only that storefront may
  // use them during the one-time migration; Saraye Hamid must never inherit
  // Padira marketplace credentials or listings.
  if (owner !== SITE_KEYS.ghalbDovom) return [];
  const legacy = await VendorModel.findOne({ service, siteKey: { $exists: false } }).lean();
  return Array.isArray(legacy?.vendors) ? legacy.vendors : [];
}

export async function getVendors(
  service: IServiceType,
  siteKey: string = currentSiteKey(),
  options: VendorReadOptions = {},
) {
  const owner = normalizeSiteKey(siteKey);
  const key = cacheKey(service, owner);
  const forceRefresh = options.fresh === true;

  // The app runs in more than one PM2 process. A write handled by process A
  // cannot invalidate process B's memory. Explicit refresh/read-back paths
  // must therefore advance the local version and skip both the cache and any
  // stale in-flight read before querying MongoDB again.
  if (forceRefresh) {
    vendorCache.delete(key);
    vendorCacheVersions.set(key, (vendorCacheVersions.get(key) ?? 0) + 1);
  }

  const now = Date.now();
  if (!forceRefresh) {
    const cached = vendorCache.get(key);
    if (cached && cached.expiresAt > now) return cached.vendors;
    if (cached) vendorCache.delete(key);
  }

  const pending = forceRefresh ? undefined : vendorReads.get(key);
  if (pending) return pending;

  const version = vendorCacheVersions.get(key) ?? 0;
  const read = readVendors(service, owner)
    .then((vendors) => {
      if ((vendorCacheVersions.get(key) ?? 0) === version) {
        vendorCache.set(key, {
          vendors,
          expiresAt: Date.now() + VENDOR_SNAPSHOT_CACHE_TTL_MS,
        });
      }
      return vendors;
    })
    .finally(() => {
      // An invalidated read may finish after a newer read has been installed.
      // Only the promise that is still current may clear the map entry.
      if (vendorReads.get(key) === read) vendorReads.delete(key);
    });
  vendorReads.set(key, read);
  return read;
}

export function getVendorsFresh(service: IServiceType, siteKey: string = currentSiteKey()) {
  return getVendors(service, siteKey, { fresh: true });
}

export async function setVendors(
  service: IServiceType,
  vendors: string | string[],
  siteKey: string = currentSiteKey(),
) {
  const owner = normalizeSiteKey(siteKey);
  await ensureIndexesOnce();
  await VendorModel.updateOne(
    { service, siteKey: owner },
    typeof vendors === 'string'
      ? { $addToSet: { vendors }, $setOnInsert: { siteKey: owner } }
      : { $set: { vendors, siteKey: owner } },
    { upsert: true },
  );
  clearVendorCache(service, owner);
}
