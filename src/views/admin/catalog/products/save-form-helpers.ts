import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { AttributeRecord, ProductDTO, ProductTypeOption } from './product-dto-types';
import type { ProductFormValues, VariantFormValue } from './save-types';
import { attributeDefaultValue, attributesArrayToRecord } from './save-attribute-helpers';
import { ensureWeightVariantAttribute } from './product-normalizers';
export { buildImportedSitePrices } from './product-import-price-utils';

export function formatDateTimeInput(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  const tzOffset = date.getTimezoneOffset() * 60000;
  const localISO = new Date(date.valueOf() - tzOffset).toISOString();
  return localISO.slice(0, 16);
}

export function formatDateObjectToInput(date?: Date | null): string {
  if (!date) return '';
  return formatDateTimeInput(date.toISOString());
}

export function parseDateInput(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return undefined;
  return parsed;
}

export function createEmptyVariant(attributes: AttributeDef[]): VariantFormValue {
  const attributeValues: AttributeRecord = {};
  attributes.forEach((attr) => {
    attributeValues[attr.key] = attributeDefaultValue(attr);
  });

  return {
    sku: '',
    active: true,
    priceModel: 'fixed',
    priceAmount: undefined,
    sitePrices: {},
    priceUnit: 'unit',
    inventoryTracking: 'unit',
    inventoryQuantity: undefined,
    inventoryLowStock: undefined,
    minimumOrderQuantity: undefined,
    maximumOrderQuantity: undefined,
    barcode: '',
    offerEnabled: false,
    offerAmount: undefined,
    offerStartsAt: '',
    offerEndsAt: '',
    offerLabel: '',
    mediaIds: [],
    attributeValues,
  };
}

/**
 * Turn the form's `{ site: amount }` into the stored `[{ site, amount, offer }]`.
 *
 * Only sites the operator actually filled in produce an entry; the rest fall back
 * to the base price at read time. The variant's offer is copied onto each entry so
 * a discount set on the product form applies on every storefront it was priced for.
 */
export function buildSitePrices<
  TOffer extends { amount: number; startsAt?: unknown; endsAt?: unknown; label?: string },
>(
  variant: VariantFormValue,
  offer?: TOffer,
): Array<{ site: string; amount: number; offer?: TOffer }> | undefined {
  const entries = Object.entries(variant.sitePrices ?? {})
    .map(([site, amount]) => ({ site: site.trim(), amount: Number(amount) }))
    .filter((entry) => entry.site && Number.isFinite(entry.amount) && entry.amount >= 0)
    .map((entry) => ({ ...entry, ...(offer ? { offer } : {}) }));

  return entries.length > 0 ? entries : undefined;
}

/**
 * Materialize the form shape used by a Digikala import.
 *
 * The marketplace payload normally has one real variant price, while the
 * product API requires each storefront price to be explicit during creation.
 * Preserve provider-supplied overrides and use that same real variant price as
 * the initial value for any missing storefront. Zero/invalid prices stay
 * absent so an import can never create a free product accidentally.
 */
export function trimmedOrUndefined(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function buildDefaultValues(
  product: ProductDTO | null | undefined,
  productTypes: ProductTypeOption[],
): ProductFormValues {
  const initialTypeId = product?.productTypeId ?? product?.['productTypeId'] ?? '';
  const resolvedTypeId = initialTypeId || productTypes[0]?.id || '';
  const productType = productTypes.find((item) => item.id === resolvedTypeId);
  const globalAttributes = productType?.attributes.filter((attr) => !attr.variant) ?? [];
  const variantAttributes = ensureWeightVariantAttribute(
    productType?.attributes.filter((attr) => attr.variant) ?? [],
  );

  const attributeValues = attributesArrayToRecord(product?.attributeValues, globalAttributes);

  const variants: VariantFormValue[] = (product?.variants ?? []).map((variant) => {
    const attributeValuesRecord = attributesArrayToRecord(
      variant.attributeValues,
      variantAttributes,
    );
    return {
      _id: variant._id,
      sku: variant.sku ?? '',
      active: variant.active ?? true,
      priceModel: variant.price?.model ?? 'fixed',
      priceAmount: variant.price?.amount,
      // Flatten `[{ site, amount }]` back into the form's `{ site: amount }` shape
      // so editing a product does not silently drop its per-storefront prices.
      sitePrices: Object.fromEntries(
        (variant.sitePrices ?? [])
          .filter((entry) => entry?.site && Number.isFinite(Number(entry.amount)))
          .map((entry) => [String(entry.site), Number(entry.amount)]),
      ),
      priceUnit: variant.price?.unitOfMeasure,
      inventoryTracking: variant.inventory?.trackingUnit ?? 'unit',
      inventoryQuantity: variant.inventory?.quantity,
      inventoryLowStock: variant.inventory?.lowStockThreshold ?? undefined,
      minimumOrderQuantity: variant.minimumOrderQuantity,
      maximumOrderQuantity: variant.maximumOrderQuantity,
      barcode: variant.barcode ?? '',
      offerEnabled: Boolean(variant.offer),
      offerAmount: variant.offer?.amount ?? undefined,
      offerStartsAt: formatDateTimeInput(variant.offer?.startsAt ?? undefined),
      offerEndsAt: formatDateTimeInput(variant.offer?.endsAt ?? undefined),
      offerLabel: variant.offer?.label ?? '',
      mediaIds: Array.isArray(variant.mediaIds) ? variant.mediaIds.map((id) => String(id)) : [],
      attributeValues: attributeValuesRecord,
    };
  });

  if (variants.length === 0) {
    variants.push(createEmptyVariant(variantAttributes));
  }

  return {
    productTypeId: resolvedTypeId,
    title: product?.title ?? '',
    slug: product?.slug ?? '',
    description: product?.description ?? '',
    brand: product?.brand ?? '',
    seoTitle: product?.seoTitle ?? '',
    seoDescription: product?.seoDescription ?? '',
    videoUrl: product?.videoUrl ?? '',
    model3d: product?.model3d?.mediaId
      ? {
          mediaId: String(product.model3d.mediaId),
          filename: product.model3d.filename ?? 'مدل سه‌بعدی',
          autoRotate: product.model3d.autoRotate ?? true,
          initialRotation: product.model3d.initialRotation ?? 20,
          backgroundColor: product.model3d.backgroundColor ?? '#F7F8FA',
          lightIntensity: product.model3d.lightIntensity ?? 1.2,
        }
      : undefined,
    status: product?.status ?? 'draft',
    showInCart: product?.showInCart ?? false,
    bundleProductIds: Array.isArray(product?.bundleProductIds)
      ? product.bundleProductIds.map(String)
      : [],
    attributeValues,
    categories: (product?.categories ?? []).map(String),
    variants,
  };
}
