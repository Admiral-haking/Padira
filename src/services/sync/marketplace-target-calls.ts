export type MarketplaceTargetCall<T = unknown> = () => Promise<T>;

/**
 * Mutations for one linked marketplace row must be ordered. Providers often
 * require the current stock/price as companion fields, so concurrent PATCHes
 * can race and leave the last response inconsistent with the requested state.
 */
export async function runMarketplaceTargetCallsSequentially<T = unknown>(
  calls: Array<MarketplaceTargetCall<T>>,
): Promise<T[]> {
  const results: T[] = [];
  for (const call of calls) results.push(await call());
  return results;
}
