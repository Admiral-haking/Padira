export type MarketplaceCategoryTheme = 'no_color_no_size' | 'colored' | 'sized';

export type MarketplaceVariantAttributeDraft = {
  id: string;
  value: string;
};

export type MarketplaceVariantDraft = {
  localVariantId?: string;
  supplierCode: string;
  sku: string;
  price: string;
  stock: string;
  active: boolean;
  colorId?: string;
  colorLabel?: string;
  sizeId?: string;
  sizeLabel?: string;
  sizeGuide?: Array<{ id: string; value: string }>;
  themeValues?: Array<{ theme_id: number; theme_value_id: number }>;
  attributes: MarketplaceVariantAttributeDraft[];
  warrantyId?: string;
  orderLimit?: string;
  shippingType?: string;
  leadTime?: string;
};

function positiveInteger(value: unknown): number | undefined {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return Math.floor(parsed);
}

function nonNegativeInteger(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

export function buildMarketplaceVariantPayload(row: MarketplaceVariantDraft) {
  const attributes = Object.fromEntries(
    row.attributes
      .map((item) => [String(item.id).trim(), String(item.value ?? '').trim()] as const)
      .filter(([id, value]) => Boolean(id && value)),
  );

  return {
    supplier_code: String(row.supplierCode ?? '').trim() || undefined,
    price: nonNegativeInteger(row.price),
    stock: nonNegativeInteger(row.stock),
    is_active: row.active !== false,
    ...(positiveInteger(row.warrantyId) ? { warranty_id: positiveInteger(row.warrantyId) } : {}),
    ...(positiveInteger(row.colorId) ? { color_id: positiveInteger(row.colorId) } : {}),
    ...(positiveInteger(row.sizeId) ? { size_id: positiveInteger(row.sizeId) } : {}),
    ...(row.themeValues?.length ? { theme_values: row.themeValues } : {}),
    ...(row.sizeGuide?.length
      ? {
          sizes: row.sizeGuide
            .map((item) => ({ id: String(item.id).trim(), value: Number(item.value) }))
            .filter((item) => item.id && Number.isFinite(item.value)),
        }
      : {}),
    ...(Object.keys(attributes).length ? { attributes } : {}),
    ...(positiveInteger(row.orderLimit) ? { order_limit: positiveInteger(row.orderLimit) } : {}),
    ...(String(row.shippingType ?? '').trim()
      ? { shipping_type: String(row.shippingType).trim() }
      : {}),
    ...(positiveInteger(row.leadTime) ? { lead_time: positiveInteger(row.leadTime) } : {}),
  };
}

export function validateMarketplaceVariantRows(
  rows: MarketplaceVariantDraft[],
  theme: MarketplaceCategoryTheme,
) {
  return rows.flatMap((row, index) => {
    const issues: string[] = [];
    if (!String(row.supplierCode ?? '').trim()) issues.push('supplier_code');
    if (!positiveInteger(row.price)) issues.push('price');
    if (Number(row.stock) < 0 || !Number.isFinite(Number(row.stock))) issues.push('stock');
    if (theme === 'colored' && !positiveInteger(row.colorId) && !row.themeValues?.length) {
      issues.push('color');
    }
    if (theme === 'sized' && !positiveInteger(row.sizeId) && !row.themeValues?.length) {
      issues.push('size');
    }
    return issues.length ? [{ row: index, issues }] : [];
  });
}
