import { normalizeDigikalaImageUrl } from '@/services/digikala/dgk-image-utils';

export function parseDigikalaProductId(value: string): string | null {
  const input = String(value ?? '').trim();
  if (/^\d+$/.test(input)) return input;

  if (/^dkp-\d+$/i.test(input)) return input.slice(4);

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'digikala.com' && !host.endsWith('.digikala.com')) return null;

  // Public links use `/product/dkp-{id}`, while seller-panel links use
  // `/pwa/product/{id}/variant`; both identify the same parent product.
  const match = url.pathname.match(/\/product\/(?:dkp-)?(\d+)/i);
  return match?.[1] ?? null;
}

/** Normalize marketplace copy before it reaches the editor/prompt.
 * Digikala payloads mix HTML, Arabic glyph variants, nbsp and invisible marks;
 * preserving those makes otherwise good imported titles look broken in both shops.
 */
const cleanText = (value: unknown) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<\s*br\s*\/?\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&(?:#x?200c|zwnj);/gi, '‌')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200b\u200e\u200f\ufeff]/g, '')
    .replace(/[ \t\r\n]+/g, ' ')
    .replace(/‌{2,}/g, '‌')
    .trim();
};

export function parseWeightGrams(value: unknown): number | undefined {
  const text = cleanText(value)
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/,/g, '.')
    .trim();
  const match = text.match(/(\d+(?:\.\d+)?)\s*(کیلوگرم|کیلو|kg|kgs|گرم|g)\b/i);
  if (!match) return undefined;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  const unit = match[2].toLocaleLowerCase('fa-IR');
  const grams = /کیلو|kg/.test(unit) ? amount * 1000 : amount;
  return Number.isSafeInteger(Math.round(grams)) ? Math.round(grams) : undefined;
}

const uniqueText = (values: unknown[]) =>
  Array.from(new Set(values.map(cleanText).filter(Boolean)));

const normalizeAttributeComparison = (value: unknown) =>
  cleanText(value)
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200b\u200c\u200e\u200f\ufeff\s|/\\_\-–—]+/g, '')
    .toLocaleLowerCase('fa-IR');

const imageUrls = (value: unknown): string[] => {
  if (typeof value === 'string') {
    const normalized = normalizeDigikalaImageUrl(value);
    return normalized ? [normalized] : [];
  }
  if (Array.isArray(value)) return value.flatMap(imageUrls);
  if (value && typeof value === 'object') {
    const item = value as {
      url?: unknown;
      urls?: unknown;
      src?: unknown;
      image_url?: unknown;
      image_src?: unknown;
      image?: unknown;
      images?: unknown;
      path?: unknown;
    };
    const direct =
      item.url ??
      item.urls ??
      item.src ??
      item.image_url ??
      item.image_src ??
      item.image ??
      item.images ??
      item.path;
    if (direct !== undefined && direct !== null) return imageUrls(direct);
    return Object.values(item).flatMap(imageUrls);
  }
  return [];
};

function variantImages(product: any, variantId: unknown): string[] {
  const id = String(variantId ?? '').trim();
  if (!id) return [];
  const sources: unknown[] = [
    product?.variants_images?.[id],
    product?.variant_images?.[id],
    product?.images?.variants?.[id],
  ];
  for (const collection of [product?.variants_images, product?.variant_images]) {
    if (!Array.isArray(collection)) continue;
    const match = collection.find((item: any) =>
      [item?.variant_id, item?.product_variant_id, item?.id].some(
        (candidate) => String(candidate ?? '').trim() === id,
      ),
    );
    if (match) sources.push(match.images ?? match.image ?? match.urls ?? match.url ?? match);
  }
  return sources.flatMap(imageUrls);
}

function themeValueText(value: any): string {
  if (typeof value === 'string' || typeof value === 'number') return cleanText(String(value));
  if (!value || typeof value !== 'object') return '';
  const direct = [value.title_fa, value.titleFa, value.title, value.label, value.name]
    .map(cleanText)
    .find(Boolean);
  if (direct) return direct;
  return themeValueText(value.value);
}

function cachedDisplayAttribute(v: any, kind: 'color' | 'size'): string {
  const displayNames = uniqueText([
    ...(Array.isArray(v?.__cachedDisplayNames) ? v.__cachedDisplayNames : []),
    v?.__cachedDisplayName,
  ]);
  if (!displayNames.length) return '';
  if (kind === 'size') {
    for (const displayName of displayNames) {
      const size = cleanText(displayName.match(/(?:سایز|size)\s*[:：-]\s*([^|,،]+)/i)?.[1]);
      if (size) return size;
    }
    return '';
  }
  const colorTitles = Array.isArray(v?.__colorTitles) ? v.__colorTitles : [];
  for (const displayName of displayNames) {
    const segments = displayName.split('|').map(cleanText);
    const color = colorTitles.map(cleanText).find((title: string) => {
      const comparableTitle = normalizeAttributeComparison(title);
      return segments.some(
        (segment: string) => normalizeAttributeComparison(segment) === comparableTitle,
      );
    });
    if (color) return color;
  }
  return '';
}

function variantAttribute(v: any, kind: 'color' | 'size'): string {
  const direct =
    kind === 'color'
      ? [v?.color?.title, v?.color?.title_fa, v?.colorName, v?.sku_config?.color]
      : [v?.size?.title, v?.size?.title_fa, v?.sizeName, v?.sku_config?.size];
  const directValue = direct.map(cleanText).find(Boolean);
  if (directValue) return directValue;

  const themes = Array.isArray(v?.theme_values) ? v.theme_values : [];
  const labels = kind === 'color' ? ['color', 'رنگ'] : ['size', 'سایز', 'اندازه'];
  for (const theme of themes) {
    const label = cleanText(
      theme?.themeLabel ?? theme?.theme_label ?? theme?.label ?? theme?.title,
    );
    if (!labels.some((candidate) => label.toLowerCase().includes(candidate))) continue;
    const value = themeValueText(theme?.themeValue ?? theme?.theme_value ?? theme?.value);
    if (value) return value;
  }

  const attributes = Array.isArray(v?.attributes) ? v.attributes : [];
  for (const attribute of attributes) {
    const label = cleanText(attribute?.label ?? attribute?.title ?? attribute?.name);
    if (!labels.some((candidate) => label.toLowerCase().includes(candidate))) continue;
    const value = themeValueText(attribute?.value ?? attribute?.values?.[0]);
    if (value) return value;
  }
  return cachedDisplayAttribute(v, kind);
}

export function normalizeDigikalaProductForPrompt(
  product: any,
  context: {
    cachedVariants?: Record<
      string,
      { displayNames?: unknown[]; displayName?: unknown; imageUrls?: unknown[] }
    >;
    sitePrices?: Record<string, Array<{ site: string; amount: number }>>;
  } = {},
) {
  const specifications = (Array.isArray(product?.specifications) ? product.specifications : [])
    .flatMap((section: any) =>
      (Array.isArray(section?.attributes) ? section.attributes : []).map((attribute: any) => ({
        section: cleanText(section?.title),
        title: cleanText(attribute?.title),
        values: (Array.isArray(attribute?.values) ? attribute.values : [attribute?.values])
          .map(cleanText)
          .filter(Boolean),
      })),
    )
    .filter((item: any) => item.title && item.values.length);
  const productWeightGrams = parseWeightGrams(
    specifications.find((item: any) => /وزن|weight/i.test(item.title))?.values?.[0],
  );

  const reviewAttributes = (
    Array.isArray(product?.review?.attributes) ? product.review.attributes : []
  ).map((attribute: any) => ({
    title: cleanText(attribute?.title),
    values: (Array.isArray(attribute?.values) ? attribute.values : [attribute?.values])
      .map(cleanText)
      .filter(Boolean),
  }));

  const expert = product?.expert_reviews ?? {};
  const communitySummary = product?.comments_overview ?? {};
  const prosAndCons = product?.pros_and_cons ?? {};
  const gallery = [
    ...imageUrls(product?.images?.main),
    ...imageUrls(product?.images?.list),
    ...imageUrls(product?.images?.gallery),
    ...imageUrls(product?.image),
    ...imageUrls(product?.thumbnail),
  ];
  const variantGallery = (Array.isArray(product?.variants) ? product.variants : []).flatMap(
    (variant: any) => [
      ...imageUrls(variant?.images),
      ...imageUrls(variant?.image),
      ...imageUrls(variant?.thumbnail),
      ...variantImages(product, variant?.id),
      ...variantImages(product, variant?.product_variant_id),
    ],
  );
  const cachedVariantGallery = Object.values(context.cachedVariants ?? {}).flatMap((variant) =>
    Array.isArray(variant?.imageUrls) ? variant.imageUrls.flatMap(imageUrls) : [],
  );

  return {
    source: `https://www.digikala.com/product/dkp-${product?.id}`,
    productId: String(product?.id ?? ''),
    titleFa: cleanText(product?.title_fa),
    titleEn: cleanText(product?.title_en),
    brand: cleanText(product?.brand?.title_fa || product?.brand?.title_en),
    category: cleanText(product?.category?.title_fa || product?.category?.title_en),
    categoryPath: (Array.isArray(product?.breadcrumb) ? product.breadcrumb : [])
      .map((item: any) => cleanText(item?.title))
      .filter(Boolean),
    status: cleanText(product?.status),
    rating: {
      scoreOutOf100: Number(product?.rating?.rate) || undefined,
      ratingCount: Number(product?.rating?.count) || 0,
      commentsCount: Number(product?.comments_count) || 0,
      questionsCount: Number(product?.questions_count) || 0,
    },
    reviewAttributes,
    specifications,
    description: cleanText(expert?.description),
    shortReview: cleanText(expert?.short_review),
    customerFeedbackSummary: cleanText(communitySummary?.overview),
    advantages: uniqueText([
      ...(expert?.technical_properties?.advantages ?? []),
      ...(prosAndCons?.advantages ?? []),
      ...(communitySummary?.advantages ?? []),
    ]),
    disadvantages: uniqueText([
      ...(expert?.technical_properties?.disadvantages ?? []),
      ...(prosAndCons?.disadvantages ?? []),
      ...(communitySummary?.disadvantages ?? []),
    ]),
    images: [...new Set([...gallery, ...variantGallery, ...cachedVariantGallery])],
    variants: (Array.isArray(product?.variants) ? product.variants : []).map((v: any) => ({
      digikalaVariantId: v?.id,
      supplierCode: cleanText(v?.seller?.code || v?.seller_code || v?.supplier_code),
      color: variantAttribute(
        {
          ...v,
          __cachedDisplayNames: context.cachedVariants?.[String(v?.id)]?.displayNames,
          __cachedDisplayName: context.cachedVariants?.[String(v?.id)]?.displayName,
          __colorTitles: product?.colors?.map((color: any) => color?.title),
        },
        'color',
      ),
      size: variantAttribute(
        {
          ...v,
          __cachedDisplayNames: context.cachedVariants?.[String(v?.id)]?.displayNames,
          __cachedDisplayName: context.cachedVariants?.[String(v?.id)]?.displayName,
        },
        'size',
      ),
      warranty: cleanText(v?.warranty?.title_fa || v?.warranty?.title_en),
      seller: cleanText(v?.seller?.title),
      stock: Number(v?.seller?.stock ?? v?.stock ?? v?.price?.stock ?? 0) || 0,
      weightGrams:
        parseWeightGrams(v?.weightGrams ?? v?.weight_grams ?? v?.weight ?? v?.package_weight) ??
        productWeightGrams,
      sellingPriceRial: v?.price?.selling_price,
      recommendedPriceRial: v?.price?.rrp_price,
      sitePrices: context.sitePrices?.[String(v?.id)] ?? [],
      minimumOrderQuantity: v?.price?.min_order_limit,
      maximumOrderQuantity: v?.price?.order_limit,
      discountPercent: v?.price?.discount_percent,
      images: [
        ...new Set([
          ...variantImages(product, v?.id),
          ...variantImages(product, v?.product_variant_id),
          ...imageUrls(v?.images),
          ...imageUrls(v?.image),
          ...imageUrls(v?.thumbnail),
          ...(context.cachedVariants?.[String(v?.id)]?.imageUrls ?? []).flatMap(imageUrls),
        ]),
      ],
    })),
  };
}
