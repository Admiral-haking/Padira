import { ensureWeightVariantAttribute } from './product-normalizers';
import { buildAttributePayload } from './save-attribute-payload';
import { buildVariantSavePayload } from './product-save-payload';
import { trimmedOrUndefined } from './save-form-helpers';
import type { ProductTypeOption } from './product-dto-types';
import type { ProductFormValues } from './save-types';

type Options = {
  values: ProductFormValues;
  productType: ProductTypeOption;
  importContext?: unknown;
  onError: (field: string, message: string) => void;
};

export function buildProductSavePayload({ values, productType, importContext, onError }: Options) {
  const globalAttributeResult = buildAttributePayload(
    values.attributeValues ?? {},
    productType.attributes.filter((attr) => !attr.variant),
    onError,
    'attributeValues',
    { allowUnknownCatalogValues: true },
  );
  let hasError = !globalAttributeResult.success;
  const variantAttributeDefs = ensureWeightVariantAttribute(
    productType.attributes.filter((attr) => attr.variant),
  );
  const variants = values.variants.map((variant, index) => {
    const result = buildVariantSavePayload(variant, variantAttributeDefs, index, onError);
    if (!result.valid) hasError = true;
    return result.payload;
  });
  return {
    hasError,
    payload: {
      productTypeId: values.productTypeId,
      title: values.title.trim(),
      slug: values.slug.trim(),
      description: trimmedOrUndefined(values.description),
      brand: trimmedOrUndefined(values.brand),
      seoTitle: trimmedOrUndefined(values.seoTitle),
      seoDescription: trimmedOrUndefined(values.seoDescription),
      videoUrl: trimmedOrUndefined(values.videoUrl),
      model3d: values.model3d?.mediaId ? values.model3d : undefined,
      status: values.status,
      showInCart: values.showInCart,
      bundleProductIds: values.bundleProductIds ?? [],
      attributeValues: globalAttributeResult.data,
      categories: values.categories ?? [],
      variants,
      ...(importContext ? { dgkImport: importContext } : {}),
    },
  };
}
