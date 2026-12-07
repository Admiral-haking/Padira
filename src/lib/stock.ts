import { normalizeInventoryQuantity } from '@/lib/inventory-state';

/**
 * Site inventory may contain up to three decimal places for weight/volume
 * tracking. Marketplace adapters remain responsible for converting their
 * outbound stock to the integer contract required by each platform.
 */
export function normalizeStock(value: unknown): number {
  return normalizeInventoryQuantity(value);
}
