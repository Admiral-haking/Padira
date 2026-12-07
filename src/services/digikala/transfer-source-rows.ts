import { normalizeDigikalaVariantThemeValues } from './transfer-planner';
import { pickDigikalaSellerCode } from './supplier-code';
import type { DigikalaTransferSourceSnapshot } from './transfer-source-snapshot';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Convert the persisted source snapshot to the canonical rows shared by the
 * single and bulk transfer dialogs. This module must remain browser-safe: the
 * snapshot loader itself also owns server-only Mongo/crypto dependencies.
 */
export function sourceSnapshotVariantsToTransferRows(
  snapshot: DigikalaTransferSourceSnapshot,
): Array<Record<string, unknown>> {
  return snapshot.variants.map((item) => {
    const row = isRecord(item) ? item : {};
    const skuConfig = isRecord(row.sku_config) ? row.sku_config : {};
    const canonical = normalizeDigikalaVariantThemeValues(
      row.theme_values ?? (isRecord(row.sku_config) ? row.sku_config.themes : undefined),
    );
    const sourceColorId =
      row.source_color_id ??
      canonical.find((item) => item.theme_type === 'colored')?.theme_value_id;
    const sourceSizeId =
      row.source_size_id ?? canonical.find((item) => item.theme_type === 'sized')?.theme_value_id;
    const sourceColor = canonical.find(
      (item) => String(item.theme_type ?? '').toLowerCase() === 'colored',
    );
    const sourceSize = canonical.find(
      (item) => String(item.theme_type ?? '').toLowerCase() === 'sized',
    );
    const stock = row.marketplace_seller_stock ?? row.warehouse_stock;
    const active = row.active ?? row.is_active ?? row.variant_active;
    return {
      ...row,
      product_variant_id: row.product_variant_id ?? row.id,
      supplier_code: pickDigikalaSellerCode(row),
      color: row.color ?? row.color_name ?? skuConfig.color ?? sourceColor?.label,
      size: row.size ?? row.size_name ?? skuConfig.size ?? sourceSize?.label,
      ...(row.size == null && row.size_name == null && skuConfig.size == null && sourceSize?.label
        ? { size: sourceSize.label }
        : {}),
      source_color_id: sourceColorId,
      source_size_id: sourceSizeId,
      color_id: row.color_id ?? sourceColorId,
      size_id: row.size_id ?? sourceSizeId,
      size_guide: row.size_guide ?? row.sizeGuide ?? row.sizes,
      // Seller API prices are Rial; the transfer payload uses Toman.
      price:
        row.price ??
        (row.price_sale != null
          ? Math.round(Number(row.price_sale) / 10)
          : row.cash_selling_price != null
            ? Math.round(Number(row.cash_selling_price) / 10)
            : undefined),
      ...(stock !== undefined && stock !== null ? { stock } : {}),
      ...(active !== undefined && active !== null ? { active } : {}),
      source_snapshot_fingerprint: snapshot.fingerprint,
    };
  });
}
