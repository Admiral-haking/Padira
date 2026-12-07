import { normalizeDigikalaSellerCode } from './supplier-code';

/** Compare seller codes across DGK response formats without losing segment boundaries. */
export function normalizeSupplierCode(value: unknown): string {
  return normalizeDigikalaSellerCode(value).toLowerCase();
}

export function resolveUniqueSupplierVariant<T extends Record<string, unknown>>(
  items: T[],
  supplierCode: string,
): { match?: T; ambiguous: boolean } {
  const normalized = normalizeSupplierCode(supplierCode);
  if (!normalized) return { ambiguous: false };
  const matches = items.filter((item) => {
    const candidates = [
      item.supplier_code,
      item.seller_code,
      (item.seller as Record<string, unknown> | undefined)?.code,
      (item.seller as Record<string, unknown> | undefined)?.supplier_code,
      (item.seller as Record<string, unknown> | undefined)?.seller_code,
      (item.supplier as Record<string, unknown> | undefined)?.code,
    ];
    return candidates.some((candidate) => normalizeSupplierCode(candidate) === normalized);
  });
  return {
    match: matches.length === 1 ? matches[0] : undefined,
    ambiguous: matches.length > 1,
  };
}
