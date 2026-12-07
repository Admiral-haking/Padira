import { revalidatePath, revalidateTag, TAGS } from '@/lib/cache';
import { SiteInfoModel, type SiteInfoDocument } from '@/models/settings/SiteInfo';
import { SiteConfigModel, type SiteConfigDocument } from '@/models/settings/SiteConfig';
import { connectMongoose } from '@/lib/mongoose';
import { getSiteSettingsKey } from './settingsKey';

const SITE_REVALIDATE_PATHS = ['/', '/blog', '/store'];
const CONFIG_REVALIDATE_PATHS = ['/', '/store', '/payments/verify'];

/**
 * Units withheld from marketplaces so the site and a marketplace can never sell
 * the same last unit. See `lib/marketplace-stock.ts`. The default is 0 so the
 * quantity entered by the operator is mirrored to marketplaces exactly; stores
 * that want an outward safety hold can set `marketplaceStockBuffer`.
 */
export const DEFAULT_MARKETPLACE_STOCK_BUFFER = 0;

export const RECOMMENDED_SCHEDULER_VALUES = {
  syncWorkerTickSeconds: 5,
  ordersSyncPeriodMinutes: 1,
  stockFromServicesPeriodMinutes: 2,
  stockToServicesPeriodMinutes: 1,
  holooAutoSweepPeriodMinutes: 2,
  seoLightPeriodMinutes: 10,
  seoMidPeriodMinutes: 60,
  seoHeavyPeriodMinutes: 1440,
} as const;

export type SchedulerConfig = Record<keyof typeof RECOMMENDED_SCHEDULER_VALUES, number>;

function cleanupPayload<T extends Record<string, unknown>>(payload: T): T {
  const update = { ...payload } as T;
  Object.keys(update).forEach((key) => {
    if (typeof update[key] === 'undefined') {
      delete update[key];
    }
  });
  return update;
}

async function revalidateSiteInfoPaths(): Promise<void> {
  await Promise.all([
    revalidateTag(TAGS.SITE_INFO),
    revalidateTag(TAGS.SETTINGS),
    ...SITE_REVALIDATE_PATHS.map((path) => revalidatePath(path)),
  ]);
}

async function revalidateSiteConfigPaths(): Promise<void> {
  await Promise.all([
    revalidateTag(TAGS.SITE_CONFIG),
    revalidateTag(TAGS.SETTINGS),
    ...CONFIG_REVALIDATE_PATHS.map((path) => revalidatePath(path)),
  ]);
}

export async function getSiteInfo() {
  await connectMongoose();
  return SiteInfoModel.findOne({ siteKey: getSiteSettingsKey() }).lean<SiteInfoDocument | null>();
}

export async function updateSiteInfo(payload: Partial<SiteInfoDocument>) {
  const update = cleanupPayload({ ...payload });
  const { _id: _unusedId, ...rest } = update;
  void _unusedId;
  const doc = await SiteInfoModel.findOneAndUpdate(
    { siteKey: getSiteSettingsKey() },
    { $set: rest, $setOnInsert: { siteKey: getSiteSettingsKey() } },
    { new: true, upsert: true },
  ).lean();
  await revalidateSiteInfoPaths();
  return doc;
}

export async function getSiteConfig() {
  await connectMongoose();
  return SiteConfigModel.findOne({
    siteKey: getSiteSettingsKey(),
  }).lean<SiteConfigDocument | null>();
}

export async function isInventoryAutoReconcileEnabled() {
  const config = await getSiteConfig();
  const raw = config?.values?.inventoryAutoReconcileEnabled;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') return raw.trim().toLowerCase() === 'true';
  return true;
}

/**
 * Repairs marketplace-side stock edits back to the latest stock owned by the
 * store. This is intentionally separate from the general inventory switch so
 * an operator can keep inventory processing alive while disabling automatic
 * correction of manual marketplace changes.
 */
export async function isExternalMarketplaceStockAutoRestoreEnabled() {
  if (!process.env.MONGO_URI) return false;
  try {
    const config = await getSiteConfig();
    return parseEnabled(
      (config?.values as Record<string, unknown> | undefined)
        ?.externalMarketplaceStockAutoRestoreEnabled,
      true,
    );
  } catch {
    return false;
  }
}

export async function isCustomerMonitoringEnabled() {
  const config = await getSiteConfig();
  const raw = config?.values?.customerMonitoringEnabled;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') return raw.trim().toLowerCase() === 'true';
  return true;
}

function positiveNumber(value: unknown, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(max, Math.floor(parsed));
}

function parseMarketplaceStockBuffer(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_MARKETPLACE_STOCK_BUFFER;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_MARKETPLACE_STOCK_BUFFER;
  return Math.min(100, Math.floor(parsed));
}

const MARKETPLACE_STOCK_BUFFER_TTL_MS = 60_000;
const bufferCache = { value: DEFAULT_MARKETPLACE_STOCK_BUFFER, refreshedAt: 0 };
// Keep cross-process changes responsive: the dedicated sync worker may not be
// the process that handled the manager's toggle request.
const INVENTORY_SYNC_TTL_MS = 1_000;
const inventorySyncCache: { value: boolean; refreshedAt: number; pending?: Promise<boolean> } = {
  value: true,
  refreshedAt: 0,
};

function parseEnabled(value: unknown, fallback = true) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.trim().toLowerCase() !== 'false';
  return fallback;
}

/**
 * Master switch for marketplace inventory only. Order ingestion deliberately
 * does not consult this flag, so sales can still be read while the operator
 * freezes both inbound/outbound stock automation.
 */
export async function isMarketplaceInventorySyncEnabled() {
  // A missing database must never turn a safety switch into an outage. This
  // also keeps pure service callers usable before application configuration is
  // present; production uses the persisted switch once Mongo is configured.
  if (!process.env.MONGO_URI) return true;
  try {
    const config = await getSiteConfig();
    return parseEnabled(
      (config?.values as Record<string, unknown> | undefined)?.marketplaceInventorySyncEnabled,
    );
  } catch {
    return true;
  }
}

/** Cached form for high-volume stock fan-out paths. */
export async function canRunMarketplaceInventorySync() {
  if (Date.now() - inventorySyncCache.refreshedAt < INVENTORY_SYNC_TTL_MS) {
    return inventorySyncCache.value;
  }
  if (!inventorySyncCache.pending) {
    inventorySyncCache.pending = isMarketplaceInventorySyncEnabled()
      .then((value) => {
        inventorySyncCache.value = value;
        inventorySyncCache.refreshedAt = Date.now();
        return value;
      })
      .finally(() => {
        inventorySyncCache.pending = undefined;
      });
  }
  return inventorySyncCache.pending;
}

/**
 * Units held back from every marketplace listing.
 *
 * Deliberately SYNCHRONOUS. This sits on the outbound stock push, and awaiting a
 * database read there would mean a slow or wedged Mongo could stall every push —
 * the precise failure mode that leaves marketplaces listing stock we no longer
 * have. Instead the value is cached and refreshed in the background, so a push
 * never waits on it.
 *
 * Before the first refresh lands (and if config is unreadable) it returns the
 * default. The default mirrors operator-entered inventory exactly unless a site
 * config explicitly enables a marketplace safety buffer.
 */
export function getMarketplaceStockBuffer(): number {
  const now = Date.now();
  if (now - bufferCache.refreshedAt > MARKETPLACE_STOCK_BUFFER_TTL_MS) {
    // Stamp before awaiting so concurrent pushes don't stampede the refresh.
    bufferCache.refreshedAt = now;
    void getSiteConfig()
      .then((config) => {
        const values = (config?.values ?? {}) as Record<string, unknown>;
        bufferCache.value = parseMarketplaceStockBuffer(values.marketplaceStockBuffer);
      })
      .catch(() => {
        bufferCache.value = DEFAULT_MARKETPLACE_STOCK_BUFFER;
      });
  }
  return bufferCache.value;
}

export async function getSchedulerConfig(): Promise<SchedulerConfig> {
  const config = await getSiteConfig();
  const values = (config?.values ?? {}) as Record<string, unknown>;
  return {
    syncWorkerTickSeconds: positiveNumber(
      values.syncWorkerTickSeconds,
      RECOMMENDED_SCHEDULER_VALUES.syncWorkerTickSeconds,
      5,
      60,
    ),
    ordersSyncPeriodMinutes: positiveNumber(
      values.ordersSyncPeriodMinutes,
      RECOMMENDED_SCHEDULER_VALUES.ordersSyncPeriodMinutes,
      1,
      60,
    ),
    stockFromServicesPeriodMinutes: positiveNumber(
      values.stockFromServicesPeriodMinutes,
      RECOMMENDED_SCHEDULER_VALUES.stockFromServicesPeriodMinutes,
      2,
      120,
    ),
    stockToServicesPeriodMinutes: positiveNumber(
      values.stockToServicesPeriodMinutes,
      RECOMMENDED_SCHEDULER_VALUES.stockToServicesPeriodMinutes,
      1,
      120,
    ),
    holooAutoSweepPeriodMinutes: positiveNumber(
      values.holooAutoSweepPeriodMinutes,
      RECOMMENDED_SCHEDULER_VALUES.holooAutoSweepPeriodMinutes,
      1,
      60,
    ),
    seoLightPeriodMinutes: positiveNumber(
      values.seoLightPeriodMinutes,
      RECOMMENDED_SCHEDULER_VALUES.seoLightPeriodMinutes,
      5,
      1440,
    ),
    seoMidPeriodMinutes: positiveNumber(
      values.seoMidPeriodMinutes,
      RECOMMENDED_SCHEDULER_VALUES.seoMidPeriodMinutes,
      15,
      1440,
    ),
    seoHeavyPeriodMinutes: positiveNumber(
      values.seoHeavyPeriodMinutes,
      RECOMMENDED_SCHEDULER_VALUES.seoHeavyPeriodMinutes,
      60,
      10080,
    ),
  };
}

export async function updateSiteConfig(payload: Partial<SiteConfigDocument>) {
  const update = cleanupPayload({ ...payload });
  const { _id: _unusedId, ...rest } = update;
  void _unusedId;
  const doc = await SiteConfigModel.findOneAndUpdate(
    { siteKey: getSiteSettingsKey() },
    { $set: rest, $setOnInsert: { siteKey: getSiteSettingsKey() } },
    { new: true, upsert: true },
  ).lean();
  await revalidateSiteConfigPaths();
  inventorySyncCache.refreshedAt = 0;
  return doc;
}

export function getStoredEnvSecretKeys(config: SiteConfigDocument | null | undefined): Set<string> {
  const raw = config?.envSecrets;
  if (!raw || typeof raw !== 'object') return new Set();
  return new Set(
    Object.entries(raw as Record<string, unknown>)
      .filter(([, value]) => typeof value === 'string' && value.length > 0)
      .map(([key]) => key),
  );
}

export function getStoredEnvValueKeys(config: SiteConfigDocument | null | undefined): Set<string> {
  const raw = config?.envValues;
  if (!raw || typeof raw !== 'object') return new Set();
  return new Set(
    Object.entries(raw as Record<string, unknown>)
      .filter(([, value]) => typeof value === 'string' && value.length > 0)
      .map(([key]) => key),
  );
}

export async function isConfigured() {
  await connectMongoose();
  const config = await SiteConfigModel.findOne({
    siteKey: getSiteSettingsKey(),
  }).lean<SiteConfigDocument | null>();
  if (!config) {
    return { ok: false, missingKeys: [] as string[] };
  }

  const required = config.requiredKeys ?? [];
  const values = (config.values ?? {}) as Record<string, unknown>;
  const missingKeys = required.filter(
    (key) => typeof values[key] === 'undefined' || values[key] === null || values[key] === '',
  );

  const ok = config.isOnboardingComplete && missingKeys.length === 0;
  return { ok, missingKeys };
}

export async function assertConfiguredOrThrow() {
  const { ok, missingKeys } = await isConfigured();
  if (!ok) {
    const error: Error & { code?: string; missingKeys?: string[] } = new Error('SETUP_REQUIRED');
    error.code = 'SETUP_REQUIRED';
    error.missingKeys = missingKeys;
    throw error;
  }
}
