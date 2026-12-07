import { getMediaIds } from './components/llm-text-helpers';

export function buildAiImageContext(
  values: Record<string, any>,
  includeVariantImages: boolean,
  firstImageIsPrimary: boolean,
): string {
  if (!includeVariantImages) return '';
  const variants = Array.isArray(values?.variants) ? values.variants : [];
  const variantImages = variants
    .map((variant: any, index: number) => {
      const mediaIds = getMediaIds(variant?.mediaIds);
      return {
        index,
        sku: variant?.sku,
        barcode: variant?.barcode,
        title: variant?.title,
        attributes: variant?.attributeValues,
        mediaIds,
        primaryMediaId: mediaIds[0],
      };
    })
    .filter((variant: any) => variant.mediaIds.length > 0);
  if (!variantImages.length) return '';
  return [
    '\n\n[CONTEXT: current variant images]',
    'You may reuse existing variant images instead of asking for new uploads.',
    firstImageIsPrimary
      ? 'The first mediaIds item is the primary image for that variant. If primary image must change, call set_variant_primary_media.'
      : 'Keep existing mediaIds order unless user asks to change the primary image.',
    JSON.stringify({ variantImages }, null, 2),
    '[/CONTEXT]',
  ].join('\n');
}
