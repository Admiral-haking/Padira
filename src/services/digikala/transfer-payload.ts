import { normalizeDigikalaSellerCode, pickDigikalaSellerCode } from './supplier-code';

export type DigikalaTransferRow = {
  product_variant_id: number;
  price: string;
  stock: string;
  seller_code: string;
  color?: unknown;
  size?: unknown;
  color_id?: unknown;
  size_id?: unknown;
  order_limit?: number;
  active?: boolean;
  size_guide?: unknown;
  theme_values?: unknown;
  warranty_id?: unknown;
  shipping_type?: unknown;
  site?: unknown;
  lead_time?: unknown;
  is_active?: unknown;
  sizes?: unknown;
  source_fields?: unknown;
};

export type DigikalaPackageDimensionsInput = {
  weight?: string;
  width?: string;
  length?: string;
  height?: string;
};

/** Normalize the untyped queue boundary used by both single and bulk flows. */
export function normalizeDigikalaTransferVariants(
  variants: unknown[],
): Array<Record<string, unknown>> {
  return variants
    .filter((variant): variant is Record<string, unknown> =>
      Boolean(variant && typeof variant === 'object' && !Array.isArray(variant)),
    )
    .map((value) => {
      // Browser rows can carry an empty `size_guide` placeholder while the
      // enriched source row still has actual values under another alias.
      const sizeGuide = [value.size_guide, value.sizeGuide, value.sizes].find((candidate) => {
        if (candidate === undefined || candidate === null || candidate === '') return false;
        return !Array.isArray(candidate) || candidate.length > 0;
      });
      return {
        ...value,
        supplier_code: pickDigikalaSellerCode(value),
        site_supplier_code: normalizeDigikalaSellerCode(value.site_supplier_code),
        ...(sizeGuide !== undefined && sizeGuide !== null && sizeGuide !== ''
          ? { size_guide: sizeGuide }
          : {}),
      };
    });
}

/** Merge a form row over the source snapshot without allowing empty UI
 * placeholders to erase source/enrichment values. */
export function mergeDigikalaTransferVariantOverride(
  source: Record<string, unknown>,
  override: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!override) return source;
  const merged = { ...source };
  const guideEntries = (value: unknown): Array<{ id: string; value: unknown }> => {
    if (Array.isArray(value))
      return value.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const row = item as Record<string, unknown>;
        const id = String(row.id ?? row.field_id ?? row.config_id ?? '').trim();
        const entry = row.value ?? row.amount ?? row.content;
        return id && entry !== undefined && entry !== null && entry !== ''
          ? [{ id, value: entry }]
          : [];
      });
    if (value && typeof value === 'object')
      return Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined && entry !== null && entry !== '')
        .map(([id, entry]) => ({ id: id.trim(), value: entry }))
        .filter((entry) => Boolean(entry.id));
    return [];
  };
  const sourceGuide = guideEntries(source.size_guide ?? source.sizeGuide ?? source.sizes);
  const overrideGuide = guideEntries(override.size_guide ?? override.sizeGuide ?? override.sizes);
  if (overrideGuide.length) {
    const byId = new Map(sourceGuide.map((entry) => [entry.id, entry.value]));
    overrideGuide.forEach((entry) => byId.set(entry.id, entry.value));
    merged.size_guide = [...byId.entries()].map(([id, value]) => ({ id, value }));
  }
  for (const [key, value] of Object.entries(override)) {
    const emptyGuide =
      (key === 'size_guide' || key === 'sizeGuide' || key === 'sizes') &&
      (value === undefined ||
        value === null ||
        value === '' ||
        (Array.isArray(value) && !value.length));
    if (value === undefined || value === null || value === '' || emptyGuide) continue;
    if (key !== 'size_guide' && key !== 'sizeGuide' && key !== 'sizes') merged[key] = value;
  }
  return merged;
}

export function buildDigikalaTransferPayload(input: {
  targetVendorId: string;
  productId: number;
  step: 'preview' | 'submit';
  rows: DigikalaTransferRow[];
  packageDimensions?: DigikalaPackageDimensionsInput;
}) {
  return {
    targetVendorId: input.targetVendorId,
    product_id: input.productId,
    step: input.step,
    ...(input.packageDimensions ? { packageDimensions: input.packageDimensions } : {}),
    variants: input.rows.map((row) => ({
      product_variant_id: row.product_variant_id,
      price: Number(row.price) || 0,
      stock: Number(row.stock) || 0,
      // Keep the wire contract unambiguous. `seller_code` is the legacy UI
      // field; the API and worker receive the canonical Digikala field.
      supplier_code: pickDigikalaSellerCode({ seller_code: row.seller_code }),
      color: row.color,
      size: row.size,
      color_id: row.color_id,
      size_id: row.size_id,
      order_limit: row.order_limit,
      active: row.active,
      is_active: row.is_active ?? row.active,
      warranty_id: row.warranty_id,
      shipping_type: row.shipping_type,
      site: row.site,
      lead_time: row.lead_time,
      size_guide: row.size_guide,
      sizes: row.sizes,
      theme_values: row.theme_values,
    })),
  };
}
