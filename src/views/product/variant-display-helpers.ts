type VariantAttributeDefinitionLike = {
  key: string;
  label: string;
  kind: string;
  variant?: boolean;
};

/**
 * Variant controls are assembled from both the product type and imported
 * variant data. Keep the map creation separate from the database loader so an
 * inferred attribute (for example, shoe size) is guaranteed to have a place to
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

/** Extract a human-readable size from Digikala's `product | color | size | ...` label. */
export function extractMarketplaceSize(displayName: unknown): string | undefined {
  if (typeof displayName !== 'string') return undefined;
  const parts = displayName
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 4) return undefined;

  const candidate = parts[2].replace(/^(?:سایز|size)\s*[:：-]?\s*/i, '').trim();
  return candidate && candidate !== '—' && candidate !== '-' ? candidate : undefined;
}

/**
 * Merge inferred definitions without producing duplicate controls when the
 * same dimension was discovered from both raw attributes and marketplace
 * metadata.
 */
export function mergeInferredVariantAttributeDefs<T extends VariantAttributeDefinitionLike>(
  base: T[],
  inferred: T[],
  hasMultipleMarketplaceSizes: boolean,
): T[] {
  const result = [...base];
  const keys = new Set(result.map((attribute) => attribute.key.trim().toLowerCase()));

  inferred.forEach((attribute) => {
    const key = attribute.key.trim().toLowerCase();
    if (!key || keys.has(key)) return;
    result.push(attribute);
    keys.add(key);
  });

  if (hasMultipleMarketplaceSizes && !keys.has('size')) {
    result.push({ key: 'size', label: 'سایز', kind: 'enum', variant: true } as T);
  }

  return result;
}
