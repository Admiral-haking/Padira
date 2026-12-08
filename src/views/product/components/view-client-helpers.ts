import type {
  ProductVariantDetail,
  ProductVariantMedia,
  VariantAttributeDefinition,
} from '../data';

export const FALLBACK_IMAGE = '/posters/padira-category-materials.svg';
export const FORMATTER = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });

export const formatPrice = (value: number) =>
  `${FORMATTER.format(Math.max(0, Math.floor(value)))} تومان`;
export const QUANTITY_FORMATTER = new Intl.NumberFormat('fa-IR', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
export const formatQuantity = (value: number) => QUANTITY_FORMATTER.format(value);
export const REVIEW_DATE_FORMATTER = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' });

export type AttributeSelection = Record<string, string | undefined>;

export type SelectionError = {
  key: string;
  message: string;
};

export function resolveVariantImage(variant?: ProductVariantDetail): string {
  if (!variant) return FALLBACK_IMAGE;
  const mediaWithFull = variant.media.find((media) => media.fullUrl);
  if (mediaWithFull?.fullUrl) {
    return mediaWithFull.fullUrl;
  }
  const mediaWithPreview = variant.media.find((media) => media.previewUrl);
  if (mediaWithPreview?.previewUrl) {
    return mediaWithPreview.previewUrl;
  }
  return FALLBACK_IMAGE;
}

export function getThumbnailSource(media: ProductVariantMedia): string {
  return media.previewUrl ?? media.fullUrl ?? FALLBACK_IMAGE;
}

export function filterVariants(
  variants: ProductVariantDetail[],
  selections: AttributeSelection,
  attributes: VariantAttributeDefinition[],
): ProductVariantDetail[] {
  return variants.filter((variant) => {
    return attributes.every((attr) => {
      const selectedValue = selections[attr.key];
      if (!selectedValue) {
        return true;
      }
      return variant.variantAttributeValues?.[attr.key] === selectedValue;
    });
  });
}

export function findExactVariant(
  variants: ProductVariantDetail[],
  selections: AttributeSelection,
  attributes: VariantAttributeDefinition[],
): ProductVariantDetail | undefined {
  if (!attributes.every((attr) => selections[attr.key])) {
    return undefined;
  }
  return variants.find((variant) =>
    attributes.every((attr) => variant.variantAttributeValues?.[attr.key] === selections[attr.key]),
  );
}

export function applySingleOptionDefaults(
  currentSelections: AttributeSelection,
  variants: ProductVariantDetail[],
  attributes: VariantAttributeDefinition[],
): AttributeSelection {
  let changed = false;
  const nextSelections: AttributeSelection = { ...currentSelections };

  attributes.forEach((attribute) => {
    if (attribute.options.length !== 1) {
      return;
    }
    if (nextSelections[attribute.key]) {
      return;
    }
    const [option] = attribute.options;
    if (!option?.value) {
      return;
    }
    const prospectiveSelections: AttributeSelection = {
      ...nextSelections,
      [attribute.key]: option.value,
    };
    const matching = filterVariants(variants, prospectiveSelections, attributes);
    if (matching.length === 0) {
      return;
    }
    nextSelections[attribute.key] = option.value;
    changed = true;
  });

  return changed ? nextSelections : currentSelections;
}

export function formatReviewDate(value?: string | null): string {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return REVIEW_DATE_FORMATTER.format(parsed);
}
