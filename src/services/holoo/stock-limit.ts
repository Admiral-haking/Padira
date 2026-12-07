import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';
import { HOLOO_CONNECTION_ID, isHolooConfigured } from '@/holoo/constants/config';
import { mapConcurrent } from '@/sync/concurrency';
import { listHolooProducts } from './product';

/**
 * Short-lived cache of per-barcode Holoo lookups. Every stock push consults the
 * limit, and each consult was a LIVE Holoo HTTP call — a bulk push or reconcile
 * run turned into hundreds of round-trips (and stalled entirely when Holoo was
 * slow). Holoo's own stock changes matter on the minutes scale, so a brief TTL
 * loses nothing. Keyed by config too, so toggling the feature invalidates.
 */
const STOCK_LIMIT_CACHE_TTL_MS = 60_000;
const STOCK_LIMIT_CACHE_MAX_ENTRIES = 5_000;
const stockLimitCache = new Map<string, { limit: HolooStockLimit; expiresAt: number }>();

/** Bound on parallel Holoo lookups for a batch (it's one small ERP server). */
const STOCK_LIMIT_LOOKUP_CONCURRENCY = 4;

function stockLimitCacheKey(cfg: HolooStockLimitConfig, barcode: string) {
  return `${cfg.enabled}:${cfg.source}:${cfg.blockUnknown}:${barcode}`;
}

function readStockLimitCache(key: string): HolooStockLimit | undefined {
  const entry = stockLimitCache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    stockLimitCache.delete(key);
    return undefined;
  }
  return entry.limit;
}

function writeStockLimitCache(key: string, limit: HolooStockLimit) {
  if (stockLimitCache.size >= STOCK_LIMIT_CACHE_MAX_ENTRIES) {
    const oldest = stockLimitCache.keys().next().value;
    if (oldest !== undefined) stockLimitCache.delete(oldest);
  }
  stockLimitCache.set(key, { limit, expiresAt: Date.now() + STOCK_LIMIT_CACHE_TTL_MS });
}

export const HOLOO_STOCK_LIMIT_CONFIG_KEY = 'config:stock_limit';

export type HolooStockLimitConfig = {
  enabled: boolean;
  source: 'holoo' | 'warehouse';
  /** When true, a barcode that is not yet present/readable in Holoo has max 0. */
  blockUnknown: boolean;
};

export type HolooStockLimit = {
  enabled: boolean;
  barcode: string;
  max?: number;
  holooFew?: number;
  source: 'holoo' | 'warehouse';
  reason?:
    | 'disabled'
    | 'not_configured'
    | 'no_barcode'
    | 'not_found'
    | 'invalid_few'
    | 'warehouse_not_ready';
};

export async function getHolooStockLimitConfig(): Promise<HolooStockLimitConfig> {
  const cfg = await getServiceInfo<Partial<HolooStockLimitConfig>>(
    'holoo',
    HOLOO_STOCK_LIMIT_CONFIG_KEY,
    HOLOO_CONNECTION_ID,
  );
  const source = cfg?.source === 'warehouse' ? 'warehouse' : 'holoo';
  return {
    enabled: Boolean(cfg?.enabled),
    source,
    blockUnknown: source === 'warehouse' ? false : Boolean(cfg?.blockUnknown),
  };
}

export async function setHolooStockLimitConfig(
  config: HolooStockLimitConfig,
): Promise<HolooStockLimitConfig> {
  const next: HolooStockLimitConfig = {
    enabled: Boolean(config.enabled),
    source: config.source === 'warehouse' ? 'warehouse' : 'holoo',
    blockUnknown: config.source === 'warehouse' ? false : Boolean(config.blockUnknown),
  };
  await setServiceInfo('holoo', HOLOO_STOCK_LIMIT_CONFIG_KEY, HOLOO_CONNECTION_ID, next);
  stockLimitCache.clear();
  return next;
}

function parseFew(value: unknown): number | undefined {
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(0, Math.floor(n));
}

function blockedUnknown(
  cfg: HolooStockLimitConfig,
  barcode: string,
  reason: HolooStockLimit['reason'],
): HolooStockLimit {
  return {
    enabled: cfg.enabled,
    barcode,
    source: cfg.source,
    ...(cfg.enabled && cfg.blockUnknown ? { max: 0, holooFew: 0 } : {}),
    reason,
  };
}

export async function getHolooStockLimitForBarcode(
  barcode: string | undefined | null,
  config?: HolooStockLimitConfig,
): Promise<HolooStockLimit> {
  const cfg = config ?? (await getHolooStockLimitConfig());
  const code = String(barcode || '').trim();
  if (!cfg.enabled)
    return { enabled: false, barcode: code, source: cfg.source, reason: 'disabled' };
  if (!code) return blockedUnknown(cfg, code, 'no_barcode');
  if (cfg.source === 'warehouse') return blockedUnknown(cfg, code, 'warehouse_not_ready');
  if (!isHolooConfigured()) return blockedUnknown(cfg, code, 'not_configured');

  const cacheKey = stockLimitCacheKey(cfg, code);
  const cached = readStockLimitCache(cacheKey);
  if (cached) return cached;

  const rows = await listHolooProducts({ code });
  const match = rows.find((p) => String(p.Code || '').trim() === code) ?? rows[0];
  const limit: HolooStockLimit = !match
    ? blockedUnknown(cfg, code, 'not_found')
    : (() => {
        const max = parseFew(match.Few);
        if (max === undefined) return blockedUnknown(cfg, code, 'invalid_few');
        return { enabled: true, barcode: code, source: 'holoo' as const, max, holooFew: max };
      })();
  writeStockLimitCache(cacheKey, limit);
  return limit;
}

export async function getHolooStockLimitsForBarcodes(
  barcodes: string[],
): Promise<Map<string, HolooStockLimit>> {
  const cfg = await getHolooStockLimitConfig();
  const unique = Array.from(new Set(barcodes.map((x) => String(x || '').trim()).filter(Boolean)));
  // Bounded parallelism: an unbounded Promise.all fired one Holoo HTTP call per
  // barcode at once (up to hundreds in a reconcile run).
  const results = await mapConcurrent(unique, STOCK_LIMIT_LOOKUP_CONCURRENCY, (barcode) =>
    getHolooStockLimitForBarcode(barcode, cfg),
  );
  const entries: Array<readonly [string, HolooStockLimit]> = [];
  results.forEach((result, index) => {
    if (result.status === 'rejected') throw result.reason;
    entries.push([unique[index], result.value as HolooStockLimit] as const);
  });
  return new Map(entries);
}

export async function assertHolooStockLimit(
  barcode: string | undefined | null,
  requested: number,
): Promise<HolooStockLimit> {
  const limit = await getHolooStockLimitForBarcode(barcode);
  const qty = Math.max(0, Math.floor(Number(requested) || 0));
  if (limit.enabled && limit.max !== undefined && qty > limit.max) {
    const sourceLabel = limit.source === 'warehouse' ? 'انبارداری' : 'هلو';
    throw new Error(
      `موجودی واردشده (${qty.toLocaleString('fa-IR')}) بیشتر از سقف موجودی ${sourceLabel} (${limit.max.toLocaleString('fa-IR')}) است.`,
    );
  }
  return limit;
}
