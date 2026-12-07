import type { MarketplaceResyncService } from '@/services/sync/marketplace-resync-planner';

const tails = new Map<string, Promise<void>>();
const activeByService = new Map<MarketplaceResyncService, number>();
const limits: Record<MarketplaceResyncService, number> = { dgk: 2, bsl: 3, snp: 3 };

function waitForCapacity(service: MarketplaceResyncService): Promise<void> {
  if ((activeByService.get(service) ?? 0) < limits[service]) return Promise.resolve();
  return new Promise((resolve) => setTimeout(() => resolve(waitForCapacity(service)), 25));
}

/** Serialize one vendor while allowing independent vendors to progress. */
export async function runMarketplaceTarget<T>(
  service: MarketplaceResyncService,
  vendorId: string,
  task: () => Promise<T>,
): Promise<T> {
  const key = `${service}:${vendorId}`;
  const previous = tails.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queued = previous.then(() => current);
  tails.set(key, queued);
  await previous;
  await waitForCapacity(service);
  activeByService.set(service, (activeByService.get(service) ?? 0) + 1);
  try {
    return await task();
  } finally {
    activeByService.set(service, Math.max(0, (activeByService.get(service) ?? 1) - 1));
    release();
    if (tails.get(key) === queued) tails.delete(key);
  }
}
