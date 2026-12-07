import { getTapinPackingBoxes, getTapinStates, listTapinShops } from './orders';

export type TapinOptionsData = {
  states: Array<{
    code: number;
    title: string;
    cities: Array<{ code: number; title: string }>;
  }>;
  boxes: Array<{ pk: number; title: string; length?: number; width?: number; height?: number }>;
  shops: Array<{ id: string; title: string }>;
  warnings: string[];
};

const OPTIONS_CACHE_TTL_MS = 30_000;
const optionsCache = new Map<string, { expiresAt: number; data: TapinOptionsData }>();
const optionsInFlight = new Map<string, Promise<TapinOptionsData>>();

function cacheKey(shopId?: string) {
  return shopId?.trim() || '__configured_shop__';
}

function envCacheTtlMs() {
  const value = Number(process.env.TAPIN_OPTIONS_CACHE_MS);
  if (!Number.isFinite(value)) return OPTIONS_CACHE_TTL_MS;
  return Math.min(5 * 60_000, Math.max(0, Math.floor(value)));
}

export function clearTapinOptionsCache() {
  optionsCache.clear();
  optionsInFlight.clear();
}

export async function loadTapinOptions(shopId?: string): Promise<TapinOptionsData> {
  const key = cacheKey(shopId);
  const cached = optionsCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const running = optionsInFlight.get(key);
  if (running) return running;

  const request = Promise.allSettled([
    getTapinStates(),
    getTapinPackingBoxes(shopId),
    listTapinShops(),
  ]).then(([statesResult, boxesResult, shopsResult]) => {
    const warnings: string[] = [];
    const states =
      statesResult.status === 'fulfilled' && Array.isArray(statesResult.value)
        ? statesResult.value
        : (warnings.push('استان‌ها و شهرها'), []);
    const boxes =
      boxesResult.status === 'fulfilled' && Array.isArray(boxesResult.value.list)
        ? boxesResult.value.list
        : (warnings.push('بسته‌بندی‌ها'), []);
    const shops =
      shopsResult.status === 'fulfilled' && Array.isArray(shopsResult.value.list)
        ? shopsResult.value.list
        : (warnings.push('فروشگاه‌ها'), []);
    const data = { states, boxes, shops, warnings } satisfies TapinOptionsData;
    optionsCache.set(key, { data, expiresAt: Date.now() + envCacheTtlMs() });
    return data;
  });

  optionsInFlight.set(key, request);
  try {
    return await request;
  } finally {
    optionsInFlight.delete(key);
  }
}
