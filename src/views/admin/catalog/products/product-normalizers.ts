import type {
  AttributeDef,
  AttributeKind,
  ColorFamily,
  ColorValue,
} from '@/business/model-access/catalog/ProductType';
import type { ProductStatus } from '@/business/model-access/catalog/Product';
import type { ProductDTO, ProductTypeOption, VariantDTO } from './product-dto-types';
import { resolveColorSwatch } from '@/components/product/card.shared';
import { normalizeColorFamily } from '@/catalog/color-family';
export { formatAttributeDisplayValue } from './product-attribute-display';

const ATTRIBUTE_KIND_VALUES: AttributeKind[] = [
  'text',
  'number',
  'boolean',
  'enum',
  'multi-enum',
  'json',
  'color',
];
const ATTRIBUTE_KIND_SET = new Set<AttributeKind>(ATTRIBUTE_KIND_VALUES);

export function ensureWeightVariantAttribute(attributes: AttributeDef[]): AttributeDef[] {
  const weightIndex = attributes.findIndex((attr) => attr.key === 'weightGrams');
  if (weightIndex >= 0) {
    const existing = attributes[weightIndex];
    const normalized: AttributeDef = {
      ...existing,
      key: 'weightGrams',
      label: existing.label?.trim() || 'وزن (گرم)',
      kind: 'number',
      variant: true,
      required: true,
      unit: existing.unit ?? 'g',
      min: existing.min ?? 1,
    };
    const next = [...attributes];
    next[weightIndex] = normalized;
    return next;
  }

  return [
    ...attributes,
    {
      key: 'weightGrams',
      label: 'وزن (گرم)',
      kind: 'number',
      variant: true,
      required: true,
      filterable: false,
      searchable: false,
      unit: 'g',
      min: 1,
    },
  ];
}

export function normalizeColorValueResponse(input: unknown): ColorValue | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const value = input as Record<string, unknown>;

  const name =
    typeof value.name === 'string'
      ? value.name.trim()
      : typeof value.rtlName === 'string'
        ? value.rtlName.trim()
        : typeof value.label === 'string'
          ? value.label.trim()
          : '';
  const rawKey = typeof value.key === 'string' ? value.key : '';
  const key = normalizeColorKey(rawKey || name);
  const swatches = Array.isArray(value.swatches)
    ? (value.swatches as unknown[])
        .map((swatch) => String(swatch))
        .map((swatch) => swatch.trim())
        .map((swatch) => {
          if (/^#[0-9a-f]{3}$/i.test(swatch)) {
            return `#${swatch
              .slice(1)
              .split('')
              .map((char) => char + char)
              .join('')}`.toUpperCase();
          }
          return /^#[0-9a-f]{6}$/i.test(swatch) ? swatch.toUpperCase() : resolveColorSwatch(swatch);
        })
        .filter((swatch) => swatch.length > 0)
    : [];

  if (!key || !name) {
    return null;
  }

  // Older product types stored only the colour name. Do not turn missing
  // swatches into black: derive a stable colour from the persisted name.
  const resolvedSwatches = swatches.length > 0 ? swatches : [resolveColorSwatch(name)];

  const familyValue = normalizeColorFamily(value.family);
  const family = typeof familyValue === 'string' ? (familyValue as ColorFamily) : undefined;

  const aliases = Array.isArray(value.aliases)
    ? (value.aliases as unknown[])
        .map((alias) => String(alias).trim())
        .filter((alias) => alias.length > 0)
    : undefined;

  const colorValue = {
    key,
    name,
    swatches: resolvedSwatches,
    family,
    rtlName:
      typeof value.rtlName === 'string' && value.rtlName.trim().length > 0
        ? value.rtlName.trim()
        : undefined,
    aliases,
    active: value.active === undefined ? true : Boolean(value.active),
  } satisfies ColorValue;

  return colorValue;
}

/** Keep Persian display names, but satisfy the persisted color-key contract. */
function normalizeColorKey(input: string): string {
  const transliterations: Record<string, string> = {
    مشکی: 'meshki',
    سفید: 'sefid',
    قرمز: 'ghermez',
    آبی: 'abi',
    سبز: 'sabz',
    زرد: 'zard',
    صورتی: 'surati',
    بنفش: 'banafshe',
    نارنجی: 'narenji',
    قهوه‌ای: 'ghahvei',
    'قهوه ای': 'ghahvei',
    طوسی: 'toosi',
    خاکستری: 'khakestari',
    کرم: 'kerem',
    طلایی: 'talayi',
    نقره‌ای: 'noghrei',
    'نقره ای': 'noghrei',
    و: 'o',
    مات: 'mat',
    روشن: 'roshan',
    تیره: 'tireh',
  };
  const trimmed = input.trim().toLowerCase();
  const translated =
    transliterations[trimmed] ??
    trimmed
      .split(/\s+/)
      .map((part) => transliterations[part] ?? part)
      .join('-');
  const normalized = translated
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  if (normalized) return normalized;
  let hash = 0;
  for (const char of trimmed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `color-${Math.abs(hash)}`;
}

export function normalizeAttributeResponse(input: unknown): AttributeDef | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const attribute = input as Record<string, unknown>;

  const key = typeof attribute.key === 'string' ? attribute.key : '';
  const label = typeof attribute.label === 'string' ? attribute.label : '';
  const rawKind = typeof attribute.kind === 'string' ? (attribute.kind as AttributeKind) : 'text';
  const kind = ATTRIBUTE_KIND_SET.has(rawKind) ? rawKind : 'text';

  if (!key || !label) {
    return null;
  }

  const enumValues = Array.isArray(attribute.enumValues)
    ? (attribute.enumValues as unknown[])
        .map((value) => String(value).trim())
        .filter((value) => value.length > 0)
    : [];

  const colorValues = Array.isArray(attribute.values)
    ? (attribute.values as unknown[])
        .map(normalizeColorValueResponse)
        .filter((value): value is ColorValue => value !== null)
    : [];

  const normalized = {
    key,
    label,
    kind,
    required: attribute.required === undefined ? undefined : Boolean(attribute.required),
    variant: attribute.variant === undefined ? undefined : Boolean(attribute.variant),
    filterable: attribute.filterable === undefined ? undefined : Boolean(attribute.filterable),
    searchable: attribute.searchable === undefined ? undefined : Boolean(attribute.searchable),
    enumValues: enumValues.length > 0 ? enumValues : undefined,
    values: colorValues.length > 0 ? colorValues : undefined,
    min: typeof attribute.min === 'number' ? attribute.min : undefined,
    max: typeof attribute.max === 'number' ? attribute.max : undefined,
    regex: typeof attribute.regex === 'string' ? attribute.regex : undefined,
    unit: typeof attribute.unit === 'string' ? attribute.unit : undefined,
  } satisfies AttributeDef;

  return normalized;
}

export function normalizeProductTypeResponse(input: Record<string, unknown>): ProductTypeOption {
  const attributes = Array.isArray(input.attributes)
    ? ((input.attributes as unknown[])
        .map(normalizeAttributeResponse)
        .filter((attr) => attr !== null) as AttributeDef[])
    : [];

  return {
    id: typeof input.id === 'string' ? input.id : typeof input._id === 'string' ? input._id : '',
    name: typeof input.name === 'string' ? input.name : '',
    version: typeof input.version === 'number' ? input.version : undefined,
    attributes,
  } satisfies ProductTypeOption;
}

function normalizeEnumValues(input: unknown): string[] {
  if (Array.isArray(input)) {
    return input
      .map((value) => {
        if (typeof value === 'object' && value !== null) {
          const record = value as Record<string, unknown>;
          return String(record.value ?? record.key ?? record.label ?? record.name ?? '').trim();
        }
        return String(value ?? '').trim();
      })
      .filter((value) => value.length > 0);
  }

  if (typeof input === 'string') {
    return input
      .split('\n')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  }

  return [];
}

function normalizeColorValues(input: unknown): ColorValue[] {
  if (!Array.isArray(input)) return [];
  const values = input
    .map((value) => {
      if (typeof value === 'object' && value !== null) {
        return normalizeColorValueResponse(value);
      }

      const name = String(value ?? '').trim();
      const key = normalizeColorKey(name);
      if (!key) return null;

      return {
        key,
        name,
        swatches: [resolveColorSwatch(name)],
        family: undefined,
        active: true,
      } satisfies ColorValue;
    })
    .filter((value): value is ColorValue => value !== null);

  // Imports can contain the same catalog color more than once (for example
  // `brown` and two translated labels). ProductType validation requires a
  // unique key, so merge duplicates before the payload reaches the API.
  const byKey = new Map<string, ColorValue>();
  for (const value of values) {
    const existing = byKey.get(value.key);
    if (!existing) {
      byKey.set(value.key, value);
      continue;
    }
    byKey.set(value.key, {
      ...existing,
      swatches: Array.from(new Set([...existing.swatches, ...value.swatches])),
      aliases: Array.from(
        new Set([...(existing.aliases ?? []), value.name, ...(value.aliases ?? [])]),
      ),
      rtlName: existing.rtlName ?? value.rtlName,
      active: existing.active || value.active,
    });
  }
  return Array.from(byKey.values());
}

export function normalizeProductTypeUpdatePayload(input: unknown): Partial<ProductTypeOption> {
  if (typeof input !== 'object' || input === null) {
    return {};
  }

  const productType = input as Record<string, unknown>;
  const attributes = Array.isArray(productType.attributes)
    ? ((productType.attributes as unknown[])
        .map((rawAttribute) => {
          if (typeof rawAttribute !== 'object' || rawAttribute === null) return null;

          const attribute = rawAttribute as Record<string, unknown>;
          const normalized = normalizeAttributeResponse(attribute);
          if (!normalized) return null;

          if (normalized.kind === 'enum' || normalized.kind === 'multi-enum') {
            const enumValues = normalizeEnumValues(
              attribute.enumValues ?? attribute.enumValuesText ?? attribute.values,
            );
            return {
              ...normalized,
              enumValues,
              values: undefined,
            } satisfies AttributeDef;
          }

          if (normalized.kind === 'color') {
            const values = normalizeColorValues(attribute.values ?? attribute.colorValues);
            return {
              ...normalized,
              enumValues: undefined,
              values,
            } satisfies AttributeDef;
          }

          return {
            ...normalized,
            enumValues: undefined,
            values: undefined,
          } satisfies AttributeDef;
        })
        .filter((attr) => attr !== null) as AttributeDef[])
    : undefined;
  const version =
    typeof productType.version === 'number'
      ? productType.version
      : typeof productType.version === 'string' && productType.version.trim().length > 0
        ? Number(productType.version)
        : undefined;

  return {
    ...(typeof productType.name === 'string' ? { name: productType.name } : {}),
    ...(Number.isInteger(version) && Number(version) > 0 ? { version } : {}),
    ...(attributes ? { attributes } : {}),
  };
}

export function normalizeAttributeValueArray(
  input: unknown,
): Array<{ key: string; value: unknown }> {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .map((item) => {
      if (typeof item !== 'object' || item === null) return null;
      const record = item as Record<string, unknown>;
      const key = typeof record.key === 'string' ? record.key : '';
      if (!key) return null;
      return { key, value: record.value };
    })
    .filter((value): value is { key: string; value: unknown } => value !== null);
}

export function normalizeVariantResponse(input: unknown): VariantDTO | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const variant = input as Record<string, unknown>;

  const price =
    typeof variant.price === 'object' && variant.price !== null
      ? ((): VariantDTO['price'] => {
          const priceRecord = variant.price as Record<string, unknown>;
          const model = priceRecord.model === 'per_unit' ? 'per_unit' : 'fixed';
          const amount = typeof priceRecord.amount === 'number' ? priceRecord.amount : undefined;
          const unit =
            typeof priceRecord.unitOfMeasure === 'string' ? priceRecord.unitOfMeasure : undefined;
          return { model, amount, unitOfMeasure: unit };
        })()
      : undefined;

  const inventory =
    typeof variant.inventory === 'object' && variant.inventory !== null
      ? ((): VariantDTO['inventory'] => {
          const inventoryRecord = variant.inventory as Record<string, unknown>;
          const trackingUnit =
            typeof inventoryRecord.trackingUnit === 'string'
              ? inventoryRecord.trackingUnit
              : undefined;
          const quantity =
            typeof inventoryRecord.quantity === 'number' ? inventoryRecord.quantity : undefined;
          const lowStockThreshold =
            typeof inventoryRecord.lowStockThreshold === 'number'
              ? inventoryRecord.lowStockThreshold
              : undefined;
          return { trackingUnit, quantity, lowStockThreshold };
        })()
      : undefined;

  const offer =
    typeof variant.offer === 'object' && variant.offer !== null
      ? ((): VariantDTO['offer'] => {
          const offerRecord = variant.offer as Record<string, unknown>;
          const amount = typeof offerRecord.amount === 'number' ? offerRecord.amount : undefined;
          const startsAt =
            typeof offerRecord.startsAt === 'string' ? offerRecord.startsAt : undefined;
          const endsAt = typeof offerRecord.endsAt === 'string' ? offerRecord.endsAt : undefined;
          const label = typeof offerRecord.label === 'string' ? offerRecord.label : undefined;
          return { amount, startsAt, endsAt, label };
        })()
      : undefined;

  const minimumOrderQuantityValue = (variant as Record<string, unknown>).minimumOrderQuantity;
  const maximumOrderQuantityValue = (variant as Record<string, unknown>).maximumOrderQuantity;
  const minimumOrderQuantity =
    typeof minimumOrderQuantityValue === 'number' ? minimumOrderQuantityValue : undefined;
  const maximumOrderQuantity =
    typeof maximumOrderQuantityValue === 'number' ? maximumOrderQuantityValue : undefined;

  const sku = typeof variant.sku === 'string' ? variant.sku : undefined;

  if (!sku) {
    return null;
  }

  return {
    _id: typeof variant._id === 'string' ? variant._id : undefined,
    sku,
    attributeValues: normalizeAttributeValueArray(variant.attributeValues),
    price,
    offer,
    inventory,
    minimumOrderQuantity,
    maximumOrderQuantity,
    mediaIds: Array.isArray(variant.mediaIds)
      ? (variant.mediaIds as unknown[]).map((id) => String(id))
      : undefined,
    barcode: typeof variant.barcode === 'string' ? variant.barcode : undefined,
    active: variant.active === undefined ? undefined : Boolean(variant.active),
  } satisfies VariantDTO;
}

export function normalizeProductResponse(
  product: Record<string, unknown> | null | undefined,
): ProductDTO | null {
  if (!product) {
    return null;
  }

  const statusValue =
    typeof product.status === 'string' ? (product.status as ProductStatus) : undefined;
  const status: ProductStatus | undefined =
    statusValue && ['draft', 'active', 'archived'].includes(statusValue) ? statusValue : undefined;

  const variants = Array.isArray(product.variants)
    ? (product.variants as unknown[])
        .map(normalizeVariantResponse)
        .filter((variant): variant is VariantDTO => variant !== null)
    : [];

  const categories = Array.isArray(product.categories)
    ? (product.categories as unknown[]).map((value) => String(value))
    : [];

  return {
    id:
      typeof product.id === 'string'
        ? product.id
        : typeof product._id === 'string'
          ? product._id
          : undefined,
    _id: typeof product._id === 'string' ? product._id : undefined,
    productTypeId: typeof product.productTypeId === 'string' ? product.productTypeId : undefined,
    title: typeof product.title === 'string' ? product.title : undefined,
    slug: typeof product.slug === 'string' ? product.slug : undefined,
    description: typeof product.description === 'string' ? product.description : undefined,
    brand: typeof product.brand === 'string' ? product.brand : undefined,
    seoTitle: typeof product.seoTitle === 'string' ? product.seoTitle : undefined,
    seoDescription: typeof product.seoDescription === 'string' ? product.seoDescription : undefined,
    videoUrl: typeof product.videoUrl === 'string' ? product.videoUrl : undefined,
    model3d:
      product.model3d && typeof product.model3d === 'object'
        ? {
            mediaId: String((product.model3d as Record<string, unknown>).mediaId ?? ''),
            filename:
              typeof (product.model3d as Record<string, unknown>).filename === 'string'
                ? String((product.model3d as Record<string, unknown>).filename)
                : undefined,
            autoRotate: (product.model3d as Record<string, unknown>).autoRotate !== false,
            initialRotation: Number(
              (product.model3d as Record<string, unknown>).initialRotation ?? 20,
            ),
            backgroundColor: String(
              (product.model3d as Record<string, unknown>).backgroundColor ?? '#F7F8FA',
            ),
            lightIntensity: Number(
              (product.model3d as Record<string, unknown>).lightIntensity ?? 1.2,
            ),
          }
        : undefined,
    status,
    showInCart: typeof product.showInCart === 'boolean' ? product.showInCart : undefined,
    bundleProductIds: Array.isArray(product.bundleProductIds)
      ? (product.bundleProductIds as unknown[]).map((value) => String(value))
      : undefined,
    attributeValues: normalizeAttributeValueArray(product.attributeValues),
    variants,
    categories,
  } satisfies ProductDTO;
}
