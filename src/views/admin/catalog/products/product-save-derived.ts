import type { BulkPrice, BulkVariant, ProductFormValues } from './save-types';
import type { ProductDTO } from './product-dto-types';
import { parseDateInput } from './save-form-helpers';

export function buildOfferDialogVariants(variants: ProductFormValues['variants']): BulkVariant[] {
  return (variants ?? []).map((variant) => {
    const priceAmount = Number(variant?.priceAmount ?? 0);
    const offerAmount = Number(variant?.offerAmount ?? 0);
    const startsAt = parseDateInput(variant?.offerStartsAt);
    const endsAt = parseDateInput(variant?.offerEndsAt);
    const price: BulkPrice = {
      model: variant?.priceModel ?? 'fixed',
      amount: Number.isFinite(priceAmount) ? priceAmount : 0,
      unitOfMeasure: variant?.priceUnit || undefined,
    };

    return {
      sku: variant?.sku ?? '',
      active: variant?.active ?? true,
      price,
      offer:
        variant?.offerEnabled &&
        (offerAmount > 0 || startsAt || endsAt || (variant?.offerLabel ?? '').trim())
          ? {
              amount: Number.isFinite(offerAmount) ? offerAmount : 0,
              label: variant?.offerLabel?.trim() || undefined,
              startsAt,
              endsAt,
            }
          : undefined,
    } satisfies BulkVariant;
  });
}

export function buildBundleProductOptions(products: ProductDTO[], currentId?: string) {
  return products
    .filter((product) => product.id && product.id !== currentId)
    .map((product) => ({
      value: String(product.id),
      label: `${product.title ?? 'بدون عنوان'}${product.slug ? ` (${product.slug})` : ''}`,
    }));
}
