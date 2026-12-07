/**
 * One marketplace order line represents one sellable site variant. Duplicate
 * rows pointing to the same variant are harmless; distinct variant ids are an
 * ambiguous mapping and must never deduct every candidate.
 */
export function resolveSingleMarketplaceVariantId(
  values: unknown[],
  context: string,
): string | undefined {
  const ids = Array.from(new Set(values.filter(Boolean).map(String)));
  if (ids.length > 1) {
    throw new Error(`marketplace_inventory_mapping_ambiguous:${context}:${ids.join(',')}`);
  }
  return ids[0];
}
