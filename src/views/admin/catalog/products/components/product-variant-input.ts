export type ProductVariantInput = Record<string, any>;

export function prepareAppendedVariant(variant: ProductVariantInput | null | undefined) {
  if (!variant) return null;
  const next = { ...variant };
  delete next._id;
  next.attributeValues = { ...(next.attributeValues ?? {}) };
  if (!next.attributeValues.weightGrams) next.attributeValues.weightGrams = 313;
  return next;
}
