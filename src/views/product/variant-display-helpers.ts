type VariantAttributeDefinitionLike = {
  key: string;
  label: string;
  kind: string;
  variant?: boolean;
};

/**
 * Variant controls are assembled from the product type and variant data. Keep
 * map creation separate from the database loader so an
 * inferred attribute (for example, pack size) is guaranteed to have a place to
 * collect its options before variants are projected.
 */
export function ensureVariantAttributeOptionMaps<T>(
  definitions: ReadonlyArray<Pick<VariantAttributeDefinitionLike, 'key'>>,
  maps: Map<string, Map<string, T>>,
): void {
  definitions.forEach(({ key }) => {
    if (key && !maps.has(key)) maps.set(key, new Map<string, T>());
  });
}

/**
 * Merge inferred definitions without producing duplicate controls when the
 * same dimension was discovered in both the product type and variant data.
 */
export function mergeInferredVariantAttributeDefs<T extends VariantAttributeDefinitionLike>(base: T[], inferred: T[]): T[] {
  const result = [...base];
  const keys = new Set(result.map((attribute) => attribute.key.trim().toLowerCase()));

  inferred.forEach((attribute) => {
    const key = attribute.key.trim().toLowerCase();
    if (!key || keys.has(key)) return;
    result.push(attribute);
    keys.add(key);
  });
  return result;
}
