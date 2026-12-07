import type { AttributeDef } from '@/models/catalog/ProductType';
import ProductTypeModel from '@/models/catalog/ProductType';
import { buildProductValidator } from '@/catalog/validation/productZod';
import { repairImportedCatalogueValues } from './productService';

export type DigikalaImportValidationIssue = {
  code?: string;
  path: Array<string | number>;
  message: string;
};

export type DigikalaImportValidationResult =
  | {
      valid: true;
      draft: Record<string, any>;
      repairedCatalogueValues: string[];
    }
  | {
      valid: false;
      issues: DigikalaImportValidationIssue[];
    };

type AttributeHolder = Record<string, unknown>;

export async function loadDigikalaImportProductType(productTypeId: string) {
  return ProductTypeModel.findById(productTypeId).lean().exec();
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function readAttributeValue(holder: AttributeHolder | undefined, key: string): unknown {
  return holder?.[key];
}

function attributeValueToPersistedValue(attribute: AttributeDef, raw: unknown): unknown {
  if (raw === undefined || raw === null || raw === '') return undefined;

  if (attribute.kind === 'color' || attribute.kind === 'enum') {
    if (typeof raw === 'object' && raw !== null) {
      const value = raw as Record<string, unknown>;
      return String(value.key ?? value.value ?? value.name ?? value.rtlName ?? '').trim();
    }
    return typeof raw === 'string' ? raw.trim() : String(raw).trim();
  }

  if (attribute.kind === 'multi-enum') {
    const values = Array.isArray(raw) ? raw : [raw];
    return values
      .map((value) => {
        if (value && typeof value === 'object') {
          const item = value as Record<string, unknown>;
          return String(item.key ?? item.value ?? item.name ?? item.label ?? '').trim();
        }
        return String(value ?? '').trim();
      })
      .filter(Boolean);
  }

  if (attribute.kind === 'number') {
    return typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
  }

  if (attribute.kind === 'boolean') return Boolean(raw);

  if (attribute.kind === 'json' && typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }

  return typeof raw === 'string' ? raw.trim() : raw;
}

function ensureWeightVariantAttribute(attributes: AttributeDef[]): AttributeDef[] {
  const existingIndex = attributes.findIndex((attribute) => attribute.key === 'weightGrams');
  if (existingIndex >= 0) {
    const next = [...attributes];
    next[existingIndex] = {
      ...next[existingIndex],
      key: 'weightGrams',
      label: next[existingIndex].label?.trim() || 'وزن (گرم)',
      kind: 'number',
      variant: true,
      required: true,
      unit: next[existingIndex].unit ?? 'g',
      min: next[existingIndex].min ?? 1,
    };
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

function buildAttributeArray(
  record: AttributeHolder | undefined,
  attributes: AttributeDef[],
): Array<{ key: string; value: unknown }> {
  const result: Array<{ key: string; value: unknown }> = [];
  for (const attribute of attributes) {
    const value = attributeValueToPersistedValue(
      attribute,
      readAttributeValue(record, attribute.key),
    );
    if (value === undefined) {
      if (attribute.kind === 'boolean' && attribute.required) {
        result.push({ key: attribute.key, value: false });
      }
      continue;
    }
    result.push({ key: attribute.key, value });
  }
  return result;
}

function buildCanonicalPayload(draft: Record<string, any>, attributes: AttributeDef[]) {
  const globalAttributes = attributes.filter((attribute) => !attribute.variant);
  const variantAttributes = ensureWeightVariantAttribute(
    attributes.filter((attribute) => attribute.variant),
  );

  return {
    productTypeId: String(draft.productTypeId ?? ''),
    title: draft.title,
    slug: draft.slug,
    description: draft.description,
    brand: draft.brand,
    seoTitle: draft.seoTitle,
    seoDescription: draft.seoDescription,
    videoUrl: draft.videoUrl,
    model3d: draft.model3d,
    status: draft.status,
    showInCart: draft.showInCart,
    categories: Array.isArray(draft.categories) ? draft.categories : [],
    attributeValues: buildAttributeArray(draft.attributeValues, globalAttributes),
    variants: Array.isArray(draft.variants)
      ? draft.variants.map((variant: Record<string, any>) => ({
          ...(variant._id ? { _id: variant._id } : {}),
          sku: variant.sku,
          attributeValues: buildAttributeArray(variant.attributeValues, variantAttributes),
          price: {
            model: variant.priceModel,
            amount: variant.priceAmount,
            unitOfMeasure: variant.priceUnit,
          },
          sitePrices: Array.isArray(variant.sitePrices)
            ? variant.sitePrices
            : Object.entries(variant.sitePrices ?? {})
                .map(([site, amount]) => ({ site, amount }))
                .filter((entry) => entry.site && entry.amount !== undefined),
          inventory: {
            trackingUnit: variant.inventoryTracking,
            quantity: variant.inventoryQuantity,
            lowStockThreshold: variant.inventoryLowStock,
          },
          minimumOrderQuantity: variant.minimumOrderQuantity,
          maximumOrderQuantity: variant.maximumOrderQuantity,
          barcode: variant.barcode,
          mediaIds: Array.isArray(variant.mediaIds) ? variant.mediaIds : undefined,
          offer:
            variant.offerEnabled && variant.offerAmount !== undefined
              ? {
                  amount: variant.offerAmount,
                  startsAt: variant.offerStartsAt || undefined,
                  endsAt: variant.offerEndsAt || undefined,
                  label: variant.offerLabel || undefined,
                }
              : undefined,
          active: variant.active,
        }))
      : [],
  };
}

function attributeArrayToRecord(value: unknown): Record<string, unknown> {
  if (!Array.isArray(value)) return {};
  return Object.fromEntries(
    value
      .filter((item) => item && typeof item === 'object')
      .map((item) => [String((item as any).key), (item as any).value]),
  );
}

function dateToFormValue(value: unknown, fallback: unknown): string {
  if (typeof fallback === 'string') return fallback;
  if (value instanceof Date && !Number.isNaN(value.valueOf())) return value.toISOString();
  return '';
}

function canonicalPayloadToFormDraft(
  parsed: Record<string, any>,
  original: Record<string, any>,
): Record<string, any> {
  return {
    productTypeId: String(parsed.productTypeId),
    title: parsed.title,
    slug: parsed.slug,
    description: parsed.description ?? '',
    brand: parsed.brand ?? '',
    seoTitle: parsed.seoTitle ?? '',
    seoDescription: parsed.seoDescription ?? '',
    videoUrl: parsed.videoUrl ?? '',
    ...(parsed.model3d ? { model3d: parsed.model3d } : {}),
    status: parsed.status ?? 'draft',
    showInCart: parsed.showInCart ?? false,
    bundleProductIds: Array.isArray(original.bundleProductIds) ? original.bundleProductIds : [],
    categories: Array.isArray(parsed.categories) ? parsed.categories.map(String) : [],
    attributeValues: attributeArrayToRecord(parsed.attributeValues),
    variants: (parsed.variants ?? []).map((variant: Record<string, any>, index: number) => {
      const source = original.variants?.[index] ?? {};
      const sitePrices = Object.fromEntries(
        (Array.isArray(variant.sitePrices) ? variant.sitePrices : [])
          .filter((entry: any) => entry?.site)
          .map((entry: any) => [String(entry.site), Number(entry.amount)]),
      );
      return {
        ...(variant._id ? { _id: String(variant._id) } : {}),
        sku: variant.sku,
        active: variant.active ?? true,
        priceModel: variant.price?.model ?? 'fixed',
        priceAmount: variant.price?.amount,
        sitePrices,
        priceUnit: variant.price?.unitOfMeasure,
        inventoryTracking: variant.inventory?.trackingUnit,
        inventoryQuantity: variant.inventory?.quantity,
        inventoryLowStock: variant.inventory?.lowStockThreshold,
        minimumOrderQuantity: variant.minimumOrderQuantity,
        maximumOrderQuantity: variant.maximumOrderQuantity,
        barcode: variant.barcode ?? '',
        offerEnabled: Boolean(variant.offer),
        offerAmount: variant.offer?.amount,
        offerStartsAt: dateToFormValue(variant.offer?.startsAt, source.offerStartsAt),
        offerEndsAt: dateToFormValue(variant.offer?.endsAt, source.offerEndsAt),
        offerLabel: variant.offer?.label ?? '',
        mediaIds: Array.isArray(variant.mediaIds) ? variant.mediaIds.map(String) : [],
        attributeValues: attributeArrayToRecord(variant.attributeValues),
      };
    }),
    ...(original.dgkImport ? { dgkImport: original.dgkImport } : {}),
  };
}

function mapIssuePath(
  path: Array<string | number>,
  attributes: AttributeDef[],
): Array<string | number> {
  const mapped = [...path];
  const variantsIndex = mapped.indexOf('variants');
  const attributeValuesIndex = mapped.indexOf('attributeValues');
  if (attributeValuesIndex >= 0) {
    const attributeIndex = mapped[attributeValuesIndex + 1];
    const availableAttributes =
      variantsIndex >= 0
        ? ensureWeightVariantAttribute(attributes.filter((item) => item.variant))
        : attributes.filter((item) => !item.variant);
    const attribute =
      typeof attributeIndex === 'number' ? availableAttributes[attributeIndex] : undefined;
    if (attribute) mapped.splice(attributeValuesIndex, 3, attribute.key);
  }
  if (variantsIndex >= 0) {
    const fieldIndex = mapped.indexOf('price', variantsIndex);
    if (fieldIndex >= 0) mapped.splice(fieldIndex, 2, 'priceAmount');
    const inventoryIndex = mapped.indexOf('inventory', variantsIndex);
    if (inventoryIndex >= 0) mapped.splice(inventoryIndex, 2, 'inventoryQuantity');
  }
  return mapped;
}

function formatIssues(error: any, attributes: AttributeDef[]): DigikalaImportValidationIssue[] {
  return (error?.issues ?? []).map((issue: any) => ({
    code: issue.code,
    path: mapIssuePath(Array.isArray(issue.path) ? issue.path : [], attributes),
    message: String(issue.message ?? 'مقدار با قرارداد سرور سازگار نیست'),
  }));
}

export function validateDigikalaImportDraftAgainstType(
  input: unknown,
  productType: any,
): DigikalaImportValidationResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      valid: false,
      issues: [{ path: [], message: 'پیش‌نویس واردشده ساختار محصول ندارد.' }],
    };
  }

  const draft = cloneJson(input as Record<string, any>);
  const type = cloneJson(productType ?? {});
  const repair = repairImportedCatalogueValues(type.attributes ?? [], draft);
  type.attributes = repair.attributes;

  try {
    const validator = buildProductValidator(type);
    const effectiveAttributes = type.attributes ?? [];
    const canonical = buildCanonicalPayload(draft, effectiveAttributes);
    const parsed = validator.productSchema.safeParse(canonical);
    if (!parsed.success) {
      return { valid: false, issues: formatIssues(parsed.error, type.attributes ?? []) };
    }

    const repairedCatalogueValues: string[] = [];
    if (repair.changed)
      repairedCatalogueValues.push('مقادیر کاتالوگ از داده واقعی واردشده اصلاح/تکمیل شد.');
    return {
      valid: true,
      draft: canonicalPayloadToFormDraft(parsed.data as Record<string, any>, draft),
      repairedCatalogueValues,
    };
  } catch (error: any) {
    return {
      valid: false,
      issues: [
        {
          path: ['productTypeId'],
          message: String(error?.message ?? 'نوع محصول با قرارداد سرور سازگار نیست'),
        },
      ],
    };
  }
}
