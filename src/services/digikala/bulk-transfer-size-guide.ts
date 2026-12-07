import {
  normalizeDigikalaSizeGuideNumber,
  resolveDigikalaSizeGuideValues,
  type DigikalaSizeGuideField,
} from './creation-contract';

export type BulkSizeGuideOverrides = Record<string, Record<string, string>>;

function identityValues(variant: Record<string, unknown>): string[] {
  return [
    variant.product_variant_id,
    variant.variant_id,
    variant.id,
    variant.supplier_code,
    variant.seller_code,
    variant.site_supplier_code,
  ]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);
}

/** Merge enrichment without overwriting values entered in the current form. */
export function mergeDigikalaEnrichedVariants<T extends object>(
  localVariants: T[],
  enrichedVariants: Array<Record<string, unknown>>,
): T[] {
  const byIdentity = new Map<string, Record<string, unknown>>();
  for (const enriched of enrichedVariants) {
    for (const identity of identityValues(enriched)) {
      if (!byIdentity.has(identity)) byIdentity.set(identity, enriched);
    }
  }
  return localVariants.map((local) => {
    const localRecord = local as Record<string, unknown>;
    const enriched = identityValues(localRecord)
      .map((identity) => byIdentity.get(identity))
      .find(Boolean);
    if (!enriched) return local;
    const definedLocalFields = Object.fromEntries(
      Object.entries(localRecord).filter(([, value]) => value !== undefined),
    );
    const merged = { ...enriched, ...definedLocalFields };
    // Empty form placeholders must not erase values fetched or enriched later.
    const guideValues = (value: unknown): Record<string, unknown> => {
      if (Array.isArray(value))
        return Object.fromEntries(
          value
            .filter((item) => item && typeof item === 'object')
            .map((item) => [String(item.id ?? item.field_id ?? ''), item.value])
            .filter(([id, value]) => id && normalizeDigikalaSizeGuideNumber(value) !== undefined),
        );
      return value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value).filter(
              ([, value]) => normalizeDigikalaSizeGuideNumber(value) !== undefined,
            ),
          )
        : {};
    };
    const values = {
      ...guideValues(enriched.size_guide ?? enriched.sizeGuide ?? enriched.sizes),
      ...guideValues(localRecord.size_guide ?? localRecord.sizeGuide ?? localRecord.sizes),
    };
    if (Object.keys(values).length)
      merged.size_guide = Object.entries(values).map(([id, value]) => ({ id, value }));
    return merged as T;
  });
}

export function bulkSizeGuideKey(productId: number, targetVendor: string): string {
  return `${productId}:${targetVendor}`;
}

export function bulkVariantKey(variant: Record<string, unknown>): string {
  return String(variant.supplier_code ?? variant.product_variant_id ?? '').trim();
}

export function applyBulkSizeGuideOverrides<T extends Record<string, unknown>>(
  variants: T[],
  overrides: BulkSizeGuideOverrides | undefined,
  fields: DigikalaSizeGuideField[],
): T[] {
  if (!overrides || !fields.length) return variants;
  return variants.map((variant) => {
    const values = overrides[bulkVariantKey(variant)];
    if (!values) return variant;
    const current = resolveDigikalaSizeGuideValues(
      fields,
      variant.size_guide ?? variant.sizeGuide ?? variant.sizes ?? variant.theme_values,
    );
    const byId = new Map(current.map((item) => [item.id, item.value]));
    fields.forEach((field) => {
      const id = String(field.id ?? '').trim();
      const value = normalizeDigikalaSizeGuideNumber(values[id]);
      if (id && value !== undefined) byId.set(id, value);
    });
    return {
      ...variant,
      size_guide: [...byId.entries()].map(([id, value]) => ({ id, value })),
    };
  });
}

export function bulkSizeGuideValues(
  variant: Record<string, unknown>,
  fields: DigikalaSizeGuideField[],
): Record<string, string> {
  return Object.fromEntries(
    resolveDigikalaSizeGuideValues(
      fields,
      variant.size_guide ?? variant.sizeGuide ?? variant.sizes ?? variant.theme_values,
    ).map((item) => [item.id, String(item.value)]),
  );
}
