/** Keep a manual inventory push below the route's bounded provider fan-out. */
export const INVENTORY_SYNC_BATCH_SIZE = 100;

export function splitInventorySyncIds(ids: string[], batchSize = INVENTORY_SYNC_BATCH_SIZE) {
  const unique = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  const safeSize = Math.max(1, Math.floor(batchSize));
  const batches: string[][] = [];
  for (let index = 0; index < unique.length; index += safeSize) {
    batches.push(unique.slice(index, index + safeSize));
  }
  return batches;
}
