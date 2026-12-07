import { createHash } from 'node:crypto';

import { dgkGetProductVariants } from './products';
import { dgkOpenApiRequest } from './open-api';
import { normalizeDigikalaVariantThemeValues } from './transfer-planner';
import { pickDigikalaSellerCode } from './supplier-code';
import { connectMongoose } from '@/lib/mongoose';
import {
  getBackgroundRequest,
  recordBackgroundRequest,
  updateBackgroundRequestSnapshot,
} from '@/services/sync/background-request-service';

const SNAPSHOT_KIND = 'digikala-transfer-source-snapshot-v2';
const SNAPSHOT_TTL_MS = 5 * 60 * 1_000;
const MAX_SNAPSHOT_BYTES = 2_000_000;

export type DigikalaSourceFieldState = 'present' | 'missing' | 'unsupported' | 'ambiguous';

export type DigikalaTransferSourceSnapshot = {
  version: 2;
  sourceVendorId: string;
  productId: string;
  fetchedAt: string;
  expiresAt: string;
  fingerprint: string;
  product: Record<string, unknown>;
  variants: Array<Record<string, unknown>>;
  fieldPresence: Record<string, DigikalaSourceFieldState>;
  sourceEndpoint?: string;
};

type SnapshotResult = {
  snapshot: DigikalaTransferSourceSnapshot;
  snapshotId: string;
  cached: boolean;
};

export function mergeDigikalaProductCreationSource(
  product: Record<string, unknown>,
  source: Record<string, unknown>,
): Record<string, unknown> {
  const category = isRecord(source.category) ? source.category : {};
  const dimension = isRecord(source.product_dimension) ? source.product_dimension : {};
  const dimensions = {
    weight: dimension.weight,
    width: dimension.width,
    length: dimension.length,
    height: dimension.height,
  };
  const hasDimensions = Object.values(dimensions).every(
    (value) => Number.isFinite(Number(value)) && Number(value) > 0,
  );
  return {
    ...product,
    ...(source.productId !== undefined ? { product_id: source.productId } : {}),
    ...(source.brand_id !== undefined ? { brand_id: source.brand_id } : {}),
    ...(source.brand !== undefined ? { brand_title: source.brand } : {}),
    ...(source.category_id !== undefined ? { category_id: source.category_id } : {}),
    ...(category.title !== undefined ? { main_category_title: category.title } : {}),
    ...(source.attributes !== undefined ? { attributes: source.attributes } : {}),
    ...(hasDimensions
      ? {
          package_weight: dimension.weight,
          package_width: dimension.width,
          package_length: dimension.length,
          package_height: dimension.height,
          packageDimensions: dimensions,
        }
      : {}),
    source_product_creation: bounded(source),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): string {
  return String(value ?? '').trim();
}

function stable(value: unknown): string {
  if (!value || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`)
    .join(',')}}`;
}

function fingerprint(value: unknown): string {
  return createHash('sha256').update(stable(value)).digest('hex');
}

function redact(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[TRUNCATED]';
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (!isRecord(value)) return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (/token|secret|cookie|authorization|password|credential/i.test(key)) continue;
    result[key] = redact(item, depth + 1);
  }
  return result;
}

function bounded(value: unknown): unknown {
  const safe = redact(value);
  const serialized = JSON.stringify(safe);
  if (serialized.length <= MAX_SNAPSHOT_BYTES) return safe;
  return {
    truncated: true,
    sha256: fingerprint(safe),
    preview: serialized.slice(0, MAX_SNAPSHOT_BYTES),
  };
}

function hasValue(value: unknown): boolean {
  if (value === 0 || value === false) return true;
  if (Array.isArray(value)) return value.length > 0;
  return text(value).length > 0;
}

function nestedValue(item: Record<string, unknown>, key: string): unknown {
  const config = item.sku_config;
  if (config && typeof config === 'object') {
    const nested = (config as Record<string, unknown>)[key];
    if (hasValue(nested)) return nested;
  }
  return item[key];
}

function rawThemeValues(item: Record<string, unknown>): unknown {
  if (hasValue(item.theme_values)) return item.theme_values;
  const config = item.sku_config;
  if (isRecord(config) && Array.isArray(config.themes)) return config.themes;
  return undefined;
}

function hasColor(item: Record<string, unknown>): boolean {
  return (
    hasValue(item.color_id) ||
    hasValue(item.color) ||
    hasValue(item.color_name) ||
    hasValue(nestedValue(item, 'color')) ||
    hasValue(item.theme_values)
  );
}

function hasSize(item: Record<string, unknown>): boolean {
  return (
    hasValue(item.size_id) ||
    hasValue(item.size) ||
    hasValue(item.size_name) ||
    hasValue(nestedValue(item, 'size')) ||
    hasValue(item.theme_values)
  );
}

function hasSizeGuide(item: Record<string, unknown>): boolean {
  return (
    hasValue(item.size_guide) ||
    hasValue(item.sizeGuide) ||
    hasValue(item.sizes) ||
    hasValue(item.extraData)
  );
}

function hasSellerCode(item: Record<string, unknown>): boolean {
  return Boolean(pickDigikalaSellerCode(item));
}

function variantIdentity(item: Record<string, unknown>): string {
  return text(item.product_variant_id ?? item.id ?? item.variant_id);
}

function needsVariantDetail(item: Record<string, unknown>): boolean {
  const config = item.sku_config;
  const hasConfig = isRecord(config) && (hasValue(config.color) || hasValue(config.size));
  const hasThemes = normalizeDigikalaVariantThemeValues(rawThemeValues(item)).length > 0;
  const hasLabels =
    hasValue(item.color) ||
    hasValue(item.size) ||
    hasValue(item.color_name) ||
    hasValue(item.size_name);
  const sized =
    normalizeDigikalaVariantThemeValues(rawThemeValues(item)).some(
      (theme) => String(theme.theme_type ?? '').toLowerCase() === 'sized',
    ) ||
    hasValue(item.size) ||
    (isRecord(config) && hasValue(config.size));
  // The seller listing already contains canonical theme IDs in this shape.
  // Detail reads do not provide numeric size-guide values and repeating them
  // for every sized variant only adds avoidable rate-limit latency.
  // Theme values do not imply that the seller-code and seller metadata are
  // present. Fetch detail when the listing omits the source seller identity.
  if (!hasSellerCode(item)) return true;
  if (hasThemes) return false;
  return (sized && !hasSizeGuide(item)) || (!hasConfig && !hasThemes && !hasLabels);
}

function mergeMissingFields(listItem: Record<string, unknown>, detail: Record<string, unknown>) {
  const merged: Record<string, unknown> = { ...listItem };
  for (const [key, value] of Object.entries(detail)) {
    if (!hasValue(merged[key]) && hasValue(value)) merged[key] = value;
  }
  if (hasValue(detail.sizes) || hasValue(detail.size_guide) || hasValue(detail.sizeGuide)) {
    merged.sizes = detail.sizes ?? detail.size_guide ?? detail.sizeGuide;
  }
  if (isRecord(detail.sku_config) && isRecord(merged.sku_config)) {
    merged.sku_config = { ...detail.sku_config, ...merged.sku_config };
  } else if (isRecord(detail.sku_config)) {
    merged.sku_config = detail.sku_config;
  }
  if (hasValue(detail.theme_values)) merged.theme_values = detail.theme_values;
  return merged;
}

async function enrichVariantDetails(sourceVendorId: string, items: Array<Record<string, unknown>>) {
  const enriched: Array<Record<string, unknown>> = [];
  for (const item of items) {
    if (!needsVariantDetail(item)) {
      enriched.push(item);
      continue;
    }
    const id = variantIdentity(item);
    if (!/^\d+$/.test(id)) {
      enriched.push(item);
      continue;
    }
    try {
      const response = await dgkOpenApiRequest<any>({
        vendorId: sourceVendorId,
        method: 'GET',
        path: ['variants', id],
      });
      const detail = isRecord(response.data?.data)
        ? response.data.data
        : isRecord(response.data?.item)
          ? response.data.item
          : isRecord(response.data)
            ? response.data
            : {};
      enriched.push(mergeMissingFields(item, detail));
    } catch {
      // A detail read is enrichment only. Keep the listing snapshot and let
      // completeness/preflight report the exact missing source fields.
      enriched.push(item);
    }
  }
  return enriched;
}

function fieldState(
  items: Array<Record<string, unknown>>,
  keys: string[],
): DigikalaSourceFieldState {
  const states = items.map((item) => keys.some((key) => hasValue(item[key])));
  if (!states.length || states.every((value) => !value)) return 'missing';
  if (states.some((value) => !value)) return 'ambiguous';
  return 'present';
}

function buildSnapshot(
  sourceVendorId: string,
  productId: string,
  raw: any,
  sourceEndpoint = '/open-api/v1/variants',
  productCreationSource: Record<string, unknown> = {},
): DigikalaTransferSourceSnapshot {
  const rawItems = Array.isArray(raw?.data?.items) ? raw.data.items : [];
  const variants = rawItems.map((item: unknown) => {
    const source = isRecord(item) ? item : { value: item };
    const sourceThemeValues = rawThemeValues(source);
    const canonical = normalizeDigikalaVariantThemeValues(sourceThemeValues);
    return bounded({
      ...source,
      ...(canonical.length
        ? { theme_values: canonical, source_theme_values: sourceThemeValues }
        : {}),
      ...(canonical.find((theme) => String(theme.theme_type ?? '').toLowerCase() === 'sized')
        ? {
            source_size_id: canonical.find(
              (theme) => String(theme.theme_type ?? '').toLowerCase() === 'sized',
            )?.theme_value_id,
          }
        : {}),
      ...(canonical.find((theme) => String(theme.theme_type ?? '').toLowerCase() === 'colored')
        ? {
            source_color_id: canonical.find(
              (theme) => String(theme.theme_type ?? '').toLowerCase() === 'colored',
            )?.theme_value_id,
          }
        : {}),
    });
  }) as Array<Record<string, unknown>>;
  const first = isRecord(rawItems[0]) ? rawItems[0] : {};
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SNAPSHOT_TTL_MS);
  const product = mergeDigikalaProductCreationSource(
    bounded({
      id: productId,
      ...first,
      title: first.title ?? first.product_title ?? first.title_fa,
      product_id: first.product_id ?? productId,
      category_id: first.category_id,
      main_category_title: first.main_category_title,
      brand_id: first.brand_id,
      brand_title: first.brand_title ?? first.brand_title_fa,
      product_url: first.product_url,
      image_src: first.image_src,
      dimension_level: first.dimension_level,
      package_weight: first.package_weight,
      package_width: first.package_width,
      package_length: first.package_length,
      package_height: first.package_height,
      packageDimensions: first.packageDimensions,
      source_metadata: raw?.data?.meta_data,
    }) as Record<string, unknown>,
    productCreationSource,
  );
  const source = { sourceVendorId, productId, product, variants };
  const fieldPresence: Record<string, DigikalaSourceFieldState> = {
    product: hasValue(product.title) ? 'present' : 'missing',
    category: hasValue(product.category_id) ? 'present' : 'missing',
    brand: hasValue(product.brand_id) || hasValue(product.brand_title) ? 'present' : 'unsupported',
    variants: variants.length ? 'present' : 'missing',
    supplier_code:
      variants.length && variants.every((item) => hasSellerCode(item)) ? 'present' : 'missing',
    barcode: fieldState(variants, ['barcode', 'product_variant_id', 'id']),
    color: variants.length && variants.every((item) => hasColor(item)) ? 'present' : 'missing',
    size: variants.length && variants.every((item) => hasSize(item)) ? 'present' : 'missing',
    size_guide:
      variants.length && variants.every((item) => hasSizeGuide(item)) ? 'present' : 'missing',
    price: fieldState(variants, ['price_sale', 'cash_selling_price', 'price_list', 'price']),
    stock: fieldState(variants, ['marketplace_seller_stock', 'warehouse_stock', 'stock']),
    active: fieldState(variants, ['active', 'is_active', 'variant_active']),
    package_dimensions: fieldState(
      [product],
      ['package_weight', 'package_width', 'package_length', 'package_height'],
    ),
  };
  return {
    version: 2,
    sourceVendorId,
    productId,
    fetchedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    fingerprint: fingerprint(source),
    product,
    variants,
    fieldPresence,
    sourceEndpoint,
  };
}

function readStoredSnapshot(value: unknown): DigikalaTransferSourceSnapshot | null {
  if (!isRecord(value) || !isRecord(value.snapshot)) return null;
  const snapshot = value.snapshot as Partial<DigikalaTransferSourceSnapshot>;
  if (
    snapshot.version !== 2 ||
    !text(snapshot.sourceVendorId) ||
    !text(snapshot.productId) ||
    !Array.isArray(snapshot.variants) ||
    !text(snapshot.sourceEndpoint) ||
    !text(snapshot.expiresAt)
  )
    return null;
  if (Date.parse(String(snapshot.expiresAt)) <= Date.now()) return null;
  return snapshot as DigikalaTransferSourceSnapshot;
}

export async function loadDigikalaTransferSourceSnapshot(input: {
  sourceVendorId: string;
  productId: string;
  forceRefresh?: boolean;
}): Promise<SnapshotResult> {
  const sourceVendorId = text(input.sourceVendorId);
  const productId = text(input.productId);
  if (!sourceVendorId) throw new Error('source_vendor_required');
  if (!/^\d+$/.test(productId)) throw new Error('product_id_invalid');
  await connectMongoose();
  const requestKey = `site:digikala-source-snapshot:v2:${sourceVendorId}:${productId}`;
  const recorded = await recordBackgroundRequest({
    requestKey,
    kind: SNAPSHOT_KIND,
    payload: { sourceVendorId, productId, version: 2 },
  });
  const existing = recorded.inserted ? null : await getBackgroundRequest(recorded.id);
  const cached = !input.forceRefresh ? readStoredSnapshot(existing?.result) : null;
  if (cached) return { snapshot: cached, snapshotId: recorded.id, cached: true };

  const [response, productCreationResponse] = await Promise.all([
    dgkGetProductVariants(sourceVendorId, productId),
    dgkOpenApiRequest<any>({
      vendorId: sourceVendorId,
      method: 'GET',
      path: ['product-creation', 'be-seller', productId],
    }).catch(() => null),
  ]);
  const listedItems = Array.isArray(response?.data?.items)
    ? (response.data.items.filter(isRecord) as unknown as Array<Record<string, unknown>>)
    : [];
  const enrichedItems = await enrichVariantDetails(sourceVendorId, listedItems);
  const snapshot = buildSnapshot(
    sourceVendorId,
    productId,
    {
      ...response,
      data: { ...response.data, items: enrichedItems },
    },
    '/open-api/v1/variants',
    isRecord(productCreationResponse?.data?.data)
      ? productCreationResponse.data.data
      : isRecord(productCreationResponse?.data)
        ? productCreationResponse.data
        : {},
  );
  await updateBackgroundRequestSnapshot({
    id: recorded.id,
    status: 'succeeded',
    executor: 'site-request',
    result: { snapshot, cached: false },
    error: null,
  });
  return { snapshot, snapshotId: recorded.id, cached: false };
}

export { sourceSnapshotVariantsToTransferRows } from './transfer-source-rows';
