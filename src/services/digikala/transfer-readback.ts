function nestedRecords(record: any): any[] {
  const queue = [record];
  const result: any[] = [];
  const seen = new Set<any>();
  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== 'object' || seen.has(current)) continue;
    seen.add(current);
    result.push(current);
    for (const key of ['data', 'variant', 'seller', 'pricing', 'inventory']) {
      if (current[key] && typeof current[key] === 'object') queue.push(current[key]);
    }
  }
  return result;
}

export function readbackNumber(record: any, keys: string[]): number | undefined {
  for (const current of nestedRecords(record)) {
    for (const key of keys) {
      const value = Number(current?.[key]);
      if (Number.isFinite(value)) return value;
    }
  }
  return undefined;
}

function readbackValue(record: any, keys: string[]): unknown {
  for (const current of nestedRecords(record)) {
    for (const key of keys) if (current[key] !== undefined) return current[key];
  }
  return undefined;
}

export function readbackActive(value: unknown): boolean | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    return !['false', '0', 'inactive', 'disabled', 'off'].includes(value.trim().toLowerCase());
  }
  return undefined;
}

/**
 * A creation response is not proof of a successful transfer. The destination
 * must echo both stock and price; otherwise the result stays unverified and is
 * shown as an actionable read-back failure instead of a false success.
 */
export function verifyTransferReadback(
  found: any,
  expected: { stock: number; priceRial: number; active: boolean },
) {
  const observedStock = readbackNumber(found, [
    'marketplace_seller_stock',
    'seller_stock',
    'stock',
    'quantity',
  ]);
  // Prefer the effective seller price when Digikala also returns the
  // catalogue/base `price` in the same record.
  const observedPrice = readbackNumber(found, [
    'price_sale',
    'seller_price',
    'selling_price',
    'price',
  ]);
  const observedActive = readbackActive(readbackValue(found, ['active', 'is_active']));
  const stockOk = observedStock !== undefined && observedStock === expected.stock;
  const priceOk = observedPrice !== undefined && observedPrice === expected.priceRial;
  const activeOk = observedActive === undefined || observedActive === expected.active;
  return {
    verified: stockOk && priceOk && activeOk,
    observedStock,
    observedPrice,
    observedActive,
    expectedStock: expected.stock,
    expectedPrice: expected.priceRial,
    expectedActive: expected.active,
  };
}
