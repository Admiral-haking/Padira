import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import { buildAttributePayload } from './save-attribute-payload';
import { buildSitePrices, trimmedOrUndefined } from './save-form-helpers';
import type { AttributeRecord } from './product-dto-types';
import type { ProductFormValues, VariantFormValue } from './save-types';

export type VariantPayloadErrorHandler = (field: string, message: string) => void;

export function buildVariantSavePayload(
  variant: VariantFormValue,
  attributeDefs: AttributeDef[],
  index: number,
  onError: VariantPayloadErrorHandler,
) {
  const attributeResult = buildAttributePayload(
    variant.attributeValues ?? ({} as AttributeRecord),
    attributeDefs,
    onError,
    `variants.${index}.attributeValues`,
    { allowUnknownCatalogValues: true },
  );
  const mediaIds = Array.isArray(variant.mediaIds)
    ? Array.from(new Set(variant.mediaIds.map((id) => id.trim()).filter(Boolean)))
    : [];
  const offer =
    variant.offerEnabled && variant.offerAmount !== undefined
      ? {
          amount: variant.offerAmount ?? 0,
          startsAt: trimmedOrUndefined(variant.offerStartsAt),
          endsAt: trimmedOrUndefined(variant.offerEndsAt),
          label: trimmedOrUndefined(variant.offerLabel),
        }
      : undefined;

  return {
    valid: attributeResult.success,
    payload: {
      ...(variant._id ? { _id: variant._id } : {}),
      sku: variant.sku.trim(),
      attributeValues: attributeResult.data,
      price: {
        model: variant.priceModel,
        amount: variant.priceAmount ?? 0,
        unitOfMeasure: trimmedOrUndefined(variant.priceUnit),
      },
      sitePrices: buildSitePrices(variant, offer),
      inventory: {
        trackingUnit: variant.inventoryTracking,
        quantity: variant.inventoryQuantity ?? 0,
        lowStockThreshold: variant.inventoryLowStock,
      },
      minimumOrderQuantity: variant.minimumOrderQuantity,
      maximumOrderQuantity: variant.maximumOrderQuantity,
      barcode: trimmedOrUndefined(variant.barcode),
      mediaIds: mediaIds.length > 0 ? mediaIds : undefined,
      offer,
      active: variant.active,
    },
  };
}

export type ProductSaveErrorSetter = (
  field: keyof ProductFormValues,
  error: { type: 'manual'; message: string },
) => void;
