/** Resolve a local variant only through a unique seller code or Digikala id. */
export function matchImportedLocalVariant<
  T extends { _id?: unknown; barcode?: unknown; sku?: unknown },
>(
  localVariants: T[],
  source: { supplierCode?: unknown; digikalaVariantId?: unknown },
): T | undefined {
  const supplierCode = String(source.supplierCode ?? '').trim();
  if (supplierCode) {
    const matches = localVariants.filter(
      (variant) => String(variant.barcode ?? '').trim() === supplierCode,
    );
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) return undefined;
  }

  const digikalaVariantId = String(source.digikalaVariantId ?? '').trim();
  if (!digikalaVariantId) return undefined;
  const matches = localVariants.filter(
    (variant) => String(variant.sku ?? '').trim() === digikalaVariantId,
  );
  return matches.length === 1 ? matches[0] : undefined;
}
