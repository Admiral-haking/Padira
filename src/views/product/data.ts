'use server';

import { cache } from 'react';
import ProductModel, { type ProductDocument } from '@/business/model-access/catalog/Product';
import ProductTypeModel, {
  type AttributeDef,
  type AttributeKind,
} from '@/business/model-access/catalog/ProductType';
import DgkVariantModel from '@/business/model-access/digikala/Variant';
import SnapVariantModel from '@/business/model-access/snapp/Variant';
import BslVariantModel from '@/business/model-access/basalaam/Variant';
import CategoryModel from '@/business/model-access/catalog/Category';
import MediaModel from '@/business/model-access/media/Media';
import { connectMongoose } from '@/lib/mongoose';
import { effectiveUnitPrice } from '@/services/catalog/productService';
import { resolveSitePrice } from '@/services/catalog/sitePricing';
import { scopedToSite } from '@/services/settings/siteScope';
import {
  getProductPriceHistory,
  type ProductPriceHistory,
} from '@/services/catalog/priceHistoryService';
import { getAnsweredQuestions, type PublicQuestion } from '@/services/reviews/questionService';
import { estimateDeliveryEta, type DeliveryEta } from '@/services/orders/etaService';
import { TOROB_MEDIA_PATH_PREFIX } from '@/services/torob/constants';
import { Types } from 'mongoose';
import { ProductReviewModel } from '@/business/model-access/reviews/ProductReview';
import { sanitizeRichHtml } from '@/utils/sanitize-html';
import { loadDigikalaOfferMap } from '@/views/store/components/product-loader';
import type { ProductDigikalaOffer } from '@/components/product/card.shared';
import {
  summarizeProductReviews,
  type ReviewSummary,
} from '@/services/reviews/reviewSummaryService';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';
import type { PublicProductSpecRow } from './components/product-spec-rows';
import {
  ensureVariantAttributeOptionMaps,
  extractMarketplaceSize,
  mergeInferredVariantAttributeDefs,
} from './variant-display-helpers';
import {
  colorHexForName,
  displayColorName,
  localizedColorName,
  normalizeColorLookup,
} from '@/services/catalog/product-color';

// True when the text carries real block/inline markup (so it should render as HTML
// rather than plain text). Imported Digikala descriptions are plain text and stay so.
const HTML_TAG_RE = /<(p|h[1-6]|ul|ol|li|strong|em|b|i|a|br|blockquote|table)\b[^>]*>/i;

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

const ALLOWED_UNITS = ['unit', 'pair', 'kg', 'g', 'lb', 'oz', 'l', 'ml'] as const;
export type Unit = (typeof ALLOWED_UNITS)[number];

function isUnit(value: string): value is Unit {
  return (ALLOWED_UNITS as readonly string[]).includes(value);
}

function normalizeUnit(unit?: string | null): Unit | undefined {
  if (!unit) return undefined;
  const normalized = unit.trim().toLowerCase();
  return isUnit(normalized) ? normalized : undefined;
}

export type ProductCategoryInfo = {
  id: string;
  name: string;
  path: string;
};

export type ProductVariantMedia = {
  id: string;
  thumbId?: string;
  mobileId?: string;
  originalId?: string;
  previewUrl?: string;
  fullUrl?: string;
  url?: string;
};

export type ProductVariantDetail = {
  id: string;
  sku: string;
  priceModel: 'fixed' | 'per_unit';
  unitPrice: number;
  unitOfMeasure?: Unit;
  finalPrice: number;
  discountPercent?: number;
  offerAmount?: number;
  offerLabel?: string;
  offerStartsAt?: string;
  offerEndsAt?: string;
  inventoryQuantity: number;
  inventoryTrackingUnit: string;
  lowStockThreshold?: number | null;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
  colorKey?: string;
  colorName?: string;
  colorSwatches?: string[];
  colorFamily?: string;
  attributes: { key: string; value: unknown }[];
  attributesSummary: string;
  attributeEntries: PublicProductSpecRow[];
  variantAttributeValues: Record<string, string>;
  media: ProductVariantMedia[];
  mediaThumbId?: string;
  weightGramsPerUnit?: number;
  barcode?: string;
};

export type VariantAttributeOption = {
  value: string;
  label: string;
  variantIds: string[];
  swatch?: string;
  swatches?: string[];
};

export type VariantAttributeDefinition = {
  key: string;
  label: string;
  kind: AttributeKind;
  isColor: boolean;
  options: VariantAttributeOption[];
};

export type ProductReview = {
  id: string;
  rating: number;
  comment?: string;
  author?: string;
  createdAt: string;
  variantSummary?: string;
  source: 'site' | 'digikala';
  verifiedPurchase: boolean;
  hasMedia: boolean;
  recommendation?: 'recommended' | 'not_recommended' | 'no_idea' | string;
  helpfulScore: number;
  helpfulCount: number;
};

export type ProductReviewStats = {
  averageRating: number;
  total: number;
  verifiedCount: number;
  withCommentCount: number;
  digikalaCount: number;
  /**
   * How many reviews gave each star, keyed 1–5. Aggregated over the whole
   * collection, not the 20-review page in `reviews`.
   */
  ratingBreakdown?: Record<number, number>;
};

export type ProductMarketplaceAvailability = {
  service: 'digikala' | 'snapp' | 'basalaam';
  label: string;
  vendorId: string;
  stock: number;
  reserved?: number;
  rows: number;
};

export type ProductDetailData = {
  id: string;
  slug: string;
  title: string;
  description?: string;
  /** Sanitised HTML when the description contains markup; undefined for plain text. */
  descriptionHtml?: string;
  seoTitle?: string;
  seoDescription?: string;
  brand?: string;
  categories: ProductCategoryInfo[];
  productTypeId?: string;
  productTypeName?: string;
  productAttributeEntries: PublicProductSpecRow[];
  variants: ProductVariantDetail[];
  activeVariantCount: number;
  hasInventory: boolean;
  colorAttributeLabel?: string;
  sizeAttributeLabel?: string;
  variantAttributes: VariantAttributeDefinition[];
  guarantee?: string;
  /**
   * General delivery estimate for the buy box. Computed on the server because
   * the estimate depends on the 14:00 cutoff — deriving it in the client buy box
   * would let server and client render different text across that boundary.
   * No province is known on the PDP, so this is the nationwide default range.
   */
  deliveryEta?: DeliveryEta;
  videoUrl?: string;
  model3d?: {
    url: string;
    filename?: string;
    autoRotate: boolean;
    initialRotation: number;
    backgroundColor: string;
    lightIntensity: number;
  };
  priceHistory?: ProductPriceHistory;
  questions?: PublicQuestion[];
  reviews?: ProductReview[];
  reviewStats?: ProductReviewStats;
  reviewSummary?: ReviewSummary;
  digikalaOffer?: ProductDigikalaOffer;
  marketplaceAvailability?: ProductMarketplaceAvailability[];
};

export type ProductMetadataData = {
  id: string;
  slug: string;
  title: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  productPrice?: number;
  productOldPrice?: number;
  hasInventory: boolean;
  guarantee?: string;
  /** Media file id for the product photo, used to build og:image (Torob reads it). */
  imageFileId?: string;
};

export type TorobProductSnapshotData = {
  slug: string;
  title: string;
  imageUrl?: string;
  finalPrice?: number;
  unitPrice?: number;
  inventoryQuantity: number;
  guarantee?: string;
  attributes: { label: string; value: string }[];
};

function toStringId(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  if (value instanceof Types.ObjectId) return value.toString();
  return undefined;
}

function formatAttributeValue(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'object') {
    if (Array.isArray(value)) {
      return value.map((item) => `${item}`).join('، ');
    }
    const maybeColor = value as { name?: string; key?: string };
    if (maybeColor?.name) {
      return maybeColor.name;
    }
    if (maybeColor?.key) {
      return maybeColor.key;
    }
    return JSON.stringify(value);
  }
  return `${value}`;
}

function normalizeMarketplaceStock(value: unknown): number {
  const parsed = Number(value ?? 0);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.max(0, Math.floor(parsed));
}

function collectColorSwatches(...sources: unknown[]): string[] {
  const seen = new Set<string>();
  const swatches: string[] = [];
  const seenObjects = new Set<object>();

  const addSwatch = (value: unknown) => {
    if (typeof value !== 'string') return;
    const trimmed = value.trim();
    if (!trimmed) return;
    // Color names belong to the label layer. Only canonical CSS colors stored
    // by the catalog are allowed to become a visual swatch.
    const normalized = colorHexForName(trimmed);
    if (!normalized && !/^(?:rgb|hsl)a?\(/i.test(trimmed)) {
      return;
    }
    const swatch = normalized ?? trimmed;
    const key = swatch.toUpperCase();
    if (seen.has(key)) return;
    seen.add(key);
    swatches.push(swatch);
  };

  const visit = (value: unknown) => {
    if (value === null || value === undefined) {
      return;
    }
    if (typeof value === 'string') {
      addSwatch(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      if (seenObjects.has(obj)) {
        return;
      }
      seenObjects.add(obj);
      if ('swatches' in obj) {
        visit(obj.swatches);
      }
      if ('swatch' in obj) {
        visit(obj.swatch);
      }
    }
  };

  sources.forEach(visit);
  return swatches;
}

function extractRawAttributeValue(
  attributes: { key: string; value: unknown }[],
  key: string,
): unknown {
  return attributes.find((attr) => attr.key === key)?.value;
}

function buildAttributeEntries(
  attributes: { key: string; value: unknown }[],
  labelMap: Map<string, string>,
  attributeDefs: AttributeDef[] = [],
): PublicProductSpecRow[] {
  const colorLabels = new Map<string, string>();
  const colorDef = attributeDefs.find((attribute) => attribute.kind === 'color');
  if (colorDef && Array.isArray(colorDef.values)) {
    colorDef.values.forEach((value) => {
      const label = displayColorName(value.name, value.rtlName, value.key);
      if (!label) return;
      [value.key, value.name, value.rtlName, ...(value.aliases ?? [])]
        .filter(Boolean)
        .forEach((candidate) => colorLabels.set(normalizeColorLookup(candidate), label));
    });
  }
  return attributes
    .map(({ key, value }) => {
      const rawFormatted = formatAttributeValue(value);
      const formatted =
        key === 'color'
          ? colorLabels.get(normalizeColorLookup(rawFormatted)) ||
            localizedColorName(rawFormatted) ||
            rawFormatted
          : rawFormatted;
      if (!formatted) return undefined;
      const label = key === 'weightGrams' ? 'وزن' : (labelMap.get(key) ?? key);
      const displayValue = key === 'weightGrams' ? `${formatted} گرم` : formatted;
      return { key, label, value: displayValue };
    })
    .filter((entry): entry is PublicProductSpecRow => entry !== undefined);
}

function buildAttributeSummary(
  attributes: { key: string; value: unknown }[],
  labelMap: Map<string, string>,
  attributeDefs: AttributeDef[] = [],
): string {
  return buildAttributeEntries(attributes, labelMap, attributeDefs)
    .map(({ label, value }) => `${label}: ${value}`)
    .join(' | ');
}

function buildMediaUrls(media: ProductVariantMedia) {
  const previewId = media.thumbId ?? media.mobileId ?? media.originalId;
  const fullId = media.originalId ?? media.mobileId ?? media.thumbId ?? previewId;

  if (previewId) {
    const previewUrl = `/api/media/${previewId}`;
    media.previewUrl = previewUrl;
    media.url = previewUrl;
  }

  if (fullId) {
    media.fullUrl = `/api/media/${fullId}`;
  }
}

function activeProductVariants(product: {
  variants?: ProductDocument['variants'];
}): ProductDocument['variants'] {
  return (product.variants ?? []).filter((variant) => variant?.active !== false);
}

function isVariantSellable(variant: ProductDocument['variants'][number] | undefined): boolean {
  return Boolean(
    variant &&
    variant.active !== false &&
    variant.inventory?.frozen !== true &&
    computeSellableQuantity({
      baseQuantity: getInventoryBaseQuantity(variant.inventory),
      reservations: getInventoryReservations(variant.inventory),
    }) > 0,
  );
}

function pickPrimaryRawVariant(product: {
  variants?: ProductDocument['variants'];
}): ProductDocument['variants'][number] | undefined {
  const variants = activeProductVariants(product);
  return variants.find(isVariantSellable) ?? variants[0];
}

function findRawGuarantee(product: {
  attrs?: unknown;
  attributeValues?: { key: string; value: unknown }[];
  variants?: ProductDocument['variants'];
}): string | undefined {
  const keys = ['guarantee', 'guaranty', 'warranty'];
  const attrs = product.attrs;
  if (attrs && typeof attrs === 'object') {
    for (const key of keys) {
      const value = attrs instanceof Map ? attrs.get(key) : (attrs as Record<string, unknown>)[key];
      const formatted = formatAttributeValue(value);
      if (formatted) return formatted;
    }
  }

  const productAttrs = Array.isArray(product.attributeValues) ? product.attributeValues : [];
  for (const attr of productAttrs) {
    if (keys.includes(attr.key?.toLowerCase?.())) {
      const formatted = formatAttributeValue(attr.value);
      if (formatted) return formatted;
    }
  }

  for (const variant of activeProductVariants(product)) {
    const variantAttrs = Array.isArray(variant.attributeValues) ? variant.attributeValues : [];
    for (const attr of variantAttrs) {
      if (keys.includes(attr.key?.toLowerCase?.())) {
        const formatted = formatAttributeValue(attr.value);
        if (formatted) return formatted;
      }
    }
  }

  return undefined;
}

function buildRawAttributeEntries(
  variant: ProductDocument['variants'][number] | undefined,
): PublicProductSpecRow[] {
  return (variant?.attributeValues ?? [])
    .map((attribute) => {
      const value = formatAttributeValue(attribute.value);
      if (!attribute.key || !value) return undefined;
      return { key: attribute.key, label: attribute.key, value };
    })
    .filter((entry): entry is PublicProductSpecRow => Boolean(entry));
}

const NON_PUBLIC_ATTRIBUTE_KEYS = new Set(['colorFamily', 'image', 'images']);

function toAttributeRecord(value: unknown): Record<string, unknown> {
  if (value instanceof Map) return Object.fromEntries(value.entries());
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function buildProductAttributeEntries(
  product: {
    attributeValues?: { key: string; value: unknown }[];
    attrs?: unknown;
  },
  attributeDefs: AttributeDef[],
  labelMap: Map<string, string>,
): PublicProductSpecRow[] {
  const variantKeys = new Set(
    attributeDefs.filter((attribute) => attribute.variant).map((attribute) => attribute.key),
  );
  const values = new Map<string, unknown>();
  (product.attributeValues ?? []).forEach((attribute) => {
    if (
      attribute.key &&
      !variantKeys.has(attribute.key) &&
      !NON_PUBLIC_ATTRIBUTE_KEYS.has(attribute.key)
    ) {
      values.set(attribute.key, attribute.value);
    }
  });

  const attrs = toAttributeRecord(product.attrs);
  attributeDefs
    .filter((attribute) => !attribute.variant)
    .forEach((attribute) => {
      if (!values.has(attribute.key) && attrs[attribute.key] !== undefined) {
        values.set(attribute.key, attrs[attribute.key]);
      }
    });
  Object.entries(attrs).forEach(([key, value]) => {
    if (!values.has(key) && !variantKeys.has(key) && !NON_PUBLIC_ATTRIBUTE_KEYS.has(key)) {
      values.set(key, value);
    }
  });

  return buildAttributeEntries(
    Array.from(values, ([key, value]) => ({ key, value })),
    labelMap,
  );
}

export async function loadProductMetadata(slug: string): Promise<ProductMetadataData | null> {
  await connectMongoose();

  const product = await ProductModel.findOne(scopedToSite({ slug, status: 'active' }), {
    slug: 1,
    title: 1,
    description: 1,
    seoTitle: 1,
    seoDescription: 1,
    attrs: 1,
    attributeValues: 1,
    variants: 1,
  }).lean();
  if (!product) return null;

  const now = new Date();
  const variant = pickPrimaryRawVariant(product);
  const unitPrice = variant ? Number(resolveSitePrice(variant).amount ?? NaN) : NaN;
  const finalPrice = variant ? effectiveUnitPrice(variant, now) : undefined;
  const hasInventory = activeProductVariants(product).some(isVariantSellable);

  // Resolve the product photo id so the page can emit a real og:image on our own
  // domain — Torob reads the product image from og:image and rejects the product
  // when it's missing. Use the same id precedence (originalId first) as the feed.
  const mediaId = Array.isArray(variant?.mediaIds) ? toStringId(variant.mediaIds[0]) : undefined;
  let imageFileId: string | undefined;
  if (mediaId && Types.ObjectId.isValid(mediaId)) {
    const media = await MediaModel.findById(mediaId, { originalId: 1, mobileId: 1, thumbId: 1 })
      .lean()
      .exec();
    imageFileId =
      toStringId(media?.originalId) ?? toStringId(media?.mobileId) ?? toStringId(media?.thumbId);
  }

  return {
    id: toStringId(product._id) ?? '',
    slug: product.slug ?? slug,
    title: product.title ?? 'بدون عنوان',
    description: product.description ?? undefined,
    seoTitle: typeof product.seoTitle === 'string' ? product.seoTitle : undefined,
    seoDescription: typeof product.seoDescription === 'string' ? product.seoDescription : undefined,
    productPrice:
      typeof finalPrice === 'number' && Number.isFinite(finalPrice) ? finalPrice : undefined,
    productOldPrice: Number.isFinite(unitPrice) ? unitPrice : undefined,
    hasInventory,
    guarantee: findRawGuarantee(product),
    imageFileId,
  };
}

export async function loadTorobProductSnapshot(
  slug: string,
): Promise<TorobProductSnapshotData | null> {
  await connectMongoose();

  const product = await ProductModel.findOne(scopedToSite({ slug, status: 'active' }), {
    slug: 1,
    title: 1,
    attrs: 1,
    attributeValues: 1,
    variants: 1,
  }).lean();
  if (!product) return null;

  const now = new Date();
  const variant = pickPrimaryRawVariant(product);
  const finalPrice = variant ? effectiveUnitPrice(variant, now) : undefined;
  const unitPrice = variant ? Number(resolveSitePrice(variant).amount ?? NaN) : NaN;
  const inventoryQuantity = variant
    ? computeSellableQuantity({
        baseQuantity: getInventoryBaseQuantity(variant.inventory),
        reservations: getInventoryReservations(variant.inventory),
      })
    : 0;
  const mediaId = Array.isArray(variant?.mediaIds) ? toStringId(variant.mediaIds[0]) : undefined;

  let imageUrl: string | undefined;
  if (mediaId && Types.ObjectId.isValid(mediaId)) {
    const media = await MediaModel.findById(mediaId, { originalId: 1, mobileId: 1, thumbId: 1 })
      .lean()
      .exec();
    // Match the Torob feed exactly (same id precedence and path) so Torob's
    // crawler can reconcile the page image with the feed's image_links.
    const previewId =
      toStringId(media?.originalId) ?? toStringId(media?.mobileId) ?? toStringId(media?.thumbId);
    imageUrl = previewId ? `${TOROB_MEDIA_PATH_PREFIX}/${previewId}` : undefined;
  }

  return {
    slug: product.slug ?? slug,
    title: product.title ?? 'بدون عنوان',
    imageUrl,
    finalPrice:
      typeof finalPrice === 'number' && Number.isFinite(finalPrice) ? finalPrice : undefined,
    unitPrice: Number.isFinite(unitPrice) ? unitPrice : undefined,
    inventoryQuantity,
    guarantee: findRawGuarantee(product),
    attributes: buildRawAttributeEntries(variant).slice(0, 8),
  };
}

const loadProductDetailUncached = async (slug: string): Promise<ProductDetailData | null> => {
  await connectMongoose();

  const product = await ProductModel.findOne(scopedToSite({ slug, status: 'active' })).lean();
  if (!product) {
    return null;
  }

  const productTypeId = toStringId(product.productTypeId);
  const [productType, categories] = await Promise.all([
    productTypeId ? ProductTypeModel.findById(productTypeId).lean() : null,
    Array.isArray(product.categories) && product.categories.length
      ? CategoryModel.find({ _id: { $in: product.categories } }, { name: 1, path: 1 }).lean()
      : [],
  ]);

  const attributeLabelMap = new Map<string, string>();
  (productType?.attributes ?? []).forEach((attribute: AttributeDef | undefined) => {
    if (attribute?.key) {
      attributeLabelMap.set(attribute.key, attribute.label ?? attribute.key);
    }
  });

  let colorAttribute = (productType?.attributes ?? []).find(
    (attr) => attr?.kind === 'color' && attr.variant,
  );

  let variantAttributeDefsRaw = (productType?.attributes ?? []).filter(
    (attr): attr is AttributeDef => Boolean(attr && attr.variant),
  );
  const productAttributeEntries = buildProductAttributeEntries(
    product,
    productType?.attributes ?? [],
    attributeLabelMap,
  );
  const attributeOptionMaps = new Map<string, Map<string, VariantAttributeOption>>();
  const attributeColorSwatchMaps = new Map<string, Map<string, string[]>>();
  variantAttributeDefsRaw.forEach((attr) => {
    attributeOptionMaps.set(attr.key, new Map());
    if (attr.kind === 'color') {
      const colorMap = new Map<string, string[]>();
      const register = (key: unknown, swatches: string[]) => {
        if (typeof key !== 'string') return;
        const trimmed = key.trim();
        if (!trimmed) return;
        colorMap.set(trimmed, swatches);
        colorMap.set(trimmed.toUpperCase(), swatches);
      };
      const colorValues = Array.isArray(attr.values) ? attr.values : [];
      colorValues
        .filter((value) => value && value.active !== false)
        .forEach((value) => {
          const normalized = collectColorSwatches(
            value?.name,
            value?.rtlName,
            value?.key,
            ...(Array.isArray(value?.aliases) ? value.aliases : []),
            value?.swatches,
          );
          if (normalized.length === 0) {
            return;
          }
          register(value?.key, normalized);
          register(value?.name, normalized);
          register(value?.rtlName, normalized);
          (Array.isArray(value?.aliases) ? value.aliases : []).forEach((alias) =>
            register(alias, normalized),
          );
        });
      attributeColorSwatchMaps.set(attr.key, colorMap);
    }
  });

  const categoryInfos: ProductCategoryInfo[] = (categories ?? [])
    .map((category) => ({
      id: toStringId(category._id) ?? '',
      name: category.name ?? '',
      path: category.path ?? '',
    }))
    .filter((category) => category.id && category.name);

  const activeVariants = (product.variants ?? []).filter((variant) => variant?.active !== false);

  const activeVariantIds = activeVariants
    .map((variant) => toStringId((variant as { _id?: unknown })._id))
    .filter((id): id is string => Boolean(id));
  const activeVariantBarcodes = activeVariants
    .map((variant) => (typeof variant.barcode === 'string' ? variant.barcode.trim() : ''))
    .filter(Boolean);
  const marketplaceVariantRows = await DgkVariantModel.find({
    $or: [
      { variantId: { $in: activeVariantIds.map((id) => new Types.ObjectId(id)) } },
      ...(activeVariantBarcodes.length ? [{ barcode: { $in: activeVariantBarcodes } }] : []),
    ],
  })
    .select({ variantId: 1, barcode: 1, displayName: 1 })
    .lean();
  const marketplaceSizeByVariantId = new Map<string, string>();
  const marketplaceSizeByBarcode = new Map<string, string>();
  marketplaceVariantRows.forEach((row) => {
    const size = extractMarketplaceSize(row.displayName);
    if (!size) return;
    const variantId = toStringId(row.variantId);
    const barcode = typeof row.barcode === 'string' ? row.barcode.trim() : '';
    if (variantId) marketplaceSizeByVariantId.set(variantId, size);
    if (barcode) marketplaceSizeByBarcode.set(barcode, size);
  });
  const marketplaceSizes = new Set([
    ...marketplaceSizeByVariantId.values(),
    ...marketplaceSizeByBarcode.values(),
  ]);

  // Imported products may carry a real variant dimension in each variant while
  // the product-type definition was saved without `variant: true`. Infer only
  // dimensions with more than one actual value so a stale definition cannot
  // hide selectable sizes or colors from shoppers.
  const declaredVariantKeys = new Set(variantAttributeDefsRaw.map((attribute) => attribute.key));
  const inferredVariantValues = new Map<string, Set<string>>();
  activeVariants.forEach((variant) => {
    (Array.isArray(variant.attributeValues) ? variant.attributeValues : []).forEach((entry) => {
      if (!entry?.key || NON_PUBLIC_ATTRIBUTE_KEYS.has(entry.key)) return;
      const formatted = formatAttributeValue(entry.value);
      if (!formatted) return;
      const values = inferredVariantValues.get(entry.key) ?? new Set<string>();
      values.add(formatted);
      inferredVariantValues.set(entry.key, values);
    });
  });
  const inferredVariantDefs: AttributeDef[] = Array.from(inferredVariantValues.entries())
    .filter(([key, values]) => !declaredVariantKeys.has(key) && values.size > 1)
    .map(
      ([key]) =>
        ({
          key,
          label: attributeLabelMap.get(key) ?? (key.toLowerCase() === 'size' ? 'سایز' : key),
          kind: key.toLowerCase().includes('color') ? 'color' : 'text',
          variant: true,
        }) as AttributeDef,
    );
  variantAttributeDefsRaw = mergeInferredVariantAttributeDefs(
    variantAttributeDefsRaw,
    inferredVariantDefs,
    marketplaceSizes.size > 1,
  );
  colorAttribute ??= variantAttributeDefsRaw.find((attribute) => attribute.kind === 'color');
  ensureVariantAttributeOptionMaps(variantAttributeDefsRaw, attributeOptionMaps);
  const sizeAttribute = variantAttributeDefsRaw.find(
    (attribute) => attribute.key.toLowerCase() === 'size',
  );

  const mediaIds = new Set<string>();
  activeVariants.forEach((variant) => {
    const ids = Array.isArray(variant.mediaIds) ? variant.mediaIds : [];
    ids.forEach((id) => {
      const asString = toStringId(id);
      if (asString) {
        mediaIds.add(asString);
      }
    });
  });

  let mediaMap = new Map<string, ProductVariantMedia>();
  if (mediaIds.size > 0) {
    const docs = await MediaModel.find({
      _id: { $in: Array.from(mediaIds).map((id) => new Types.ObjectId(id)) },
    })
      .select({ originalId: 1, mobileId: 1, thumbId: 1 })
      .lean();
    mediaMap = new Map(
      docs.map((doc) => {
        const id = toStringId(doc._id) ?? '';
        const media: ProductVariantMedia = {
          id,
          originalId: toStringId(doc.originalId),
          mobileId: toStringId(doc.mobileId),
          thumbId: toStringId(doc.thumbId),
        };
        buildMediaUrls(media);
        return [id, media];
      }),
    );
  }

  const now = new Date();

  const variants: ProductVariantDetail[] = activeVariants.map((variant) => {
    const variantId =
      toStringId((variant as { _id?: unknown })._id) ??
      variant.sku ??
      Math.random().toString(36).slice(2);
    const priceModel = variant.price?.model === 'per_unit' ? 'per_unit' : 'fixed';
    const sitePrice = resolveSitePrice(variant as ProductDocument['variants'][number]);
    const unitPrice = Number(sitePrice.amount ?? 0);
    const finalPrice = effectiveUnitPrice(variant as ProductDocument['variants'][number], now);
    let discountPercent: number | undefined;
    if (sitePrice.offer && finalPrice < unitPrice && unitPrice > 0) {
      discountPercent = Math.round(((unitPrice - finalPrice) / unitPrice) * 100);
    }
    const inventoryQuantity =
      variant.inventory?.frozen === true
        ? 0
        : computeSellableQuantity({
            baseQuantity: getInventoryBaseQuantity(variant.inventory),
            reservations: getInventoryReservations(variant.inventory),
          });
    const lowStockThreshold = variant.inventory?.lowStockThreshold ?? undefined;
    const mediaList = Array.isArray(variant.mediaIds)
      ? variant.mediaIds
          .map((id) => toStringId(id))
          .filter((id): id is string => Boolean(id))
          .map((id) => mediaMap.get(id))
          .filter((item): item is ProductVariantMedia => Boolean(item))
      : [];
    const chosenMedia = mediaList[0];
    const mediaThumbFileId =
      chosenMedia?.thumbId ?? chosenMedia?.mobileId ?? chosenMedia?.originalId;
    const marketplaceSize =
      marketplaceSizeByVariantId.get(variantId) ??
      (typeof variant.barcode === 'string'
        ? marketplaceSizeByBarcode.get(variant.barcode.trim())
        : undefined);
    const rawAttributes = Array.isArray(variant.attributeValues) ? variant.attributeValues : [];
    const attributes = [
      ...rawAttributes,
      ...(marketplaceSize &&
      !rawAttributes.some(
        (attribute) => attribute.key === 'size' && Boolean(formatAttributeValue(attribute.value)),
      )
        ? [{ key: 'size', value: marketplaceSize }]
        : []),
    ];
    const attributeEntries = buildAttributeEntries(
      attributes,
      attributeLabelMap,
      variantAttributeDefsRaw,
    );
    const attributesSummary = buildAttributeSummary(
      attributes,
      attributeLabelMap,
      variantAttributeDefsRaw,
    );
    const variantAttributeValues: Record<string, string> = {};
    const colorRawValues: unknown[] = [];

    variantAttributeDefsRaw.forEach((attr) => {
      const rawValue = extractRawAttributeValue(attributes, attr.key);
      let optionValue: string | undefined;
      let optionLabel: string | undefined;
      let paletteSwatches: string[] | undefined;

      if (attr.kind === 'color') {
        const formatted = formatAttributeValue(rawValue);
        const colorValues = Array.isArray(attr.values) ? attr.values : [];
        const colorDefinition = colorValues.find((value) => {
          const candidates = [value.key, value.name, value.rtlName, ...(value.aliases ?? [])];
          return [variant.colorKey, variant.colorName, formatted]
            .filter(Boolean)
            .some((candidate) =>
              candidates.some(
                (known) => normalizeColorLookup(known) === normalizeColorLookup(candidate),
              ),
            );
        });
        optionValue =
          colorDefinition?.key ?? variant.colorKey ?? formatted ?? variant.colorName ?? undefined;
        optionLabel =
          displayColorName(
            colorDefinition?.name,
            colorDefinition?.rtlName,
            variant.colorName,
            formatted,
            variant.colorKey,
          ) || 'رنگ ثبت‌شده';
        if (!optionValue && optionLabel) {
          optionValue = optionLabel;
        }
        const palette = attributeColorSwatchMaps.get(attr.key);
        const lookupPalette = (candidate: string | undefined) => {
          if (!candidate) return undefined;
          const trimmed = candidate.trim();
          if (!trimmed) return undefined;
          return palette?.get(trimmed) ?? palette?.get(trimmed.toUpperCase());
        };
        paletteSwatches = lookupPalette(optionValue) ?? lookupPalette(optionLabel);
        colorRawValues.push(rawValue, paletteSwatches);
      } else {
        optionValue = formatAttributeValue(rawValue);
        optionLabel = optionValue;
      }

      if (!optionValue) {
        return;
      }

      variantAttributeValues[attr.key] = optionValue;
      const optionMap = attributeOptionMaps.get(attr.key);
      if (!optionMap) return;

      const swatches =
        attr.kind === 'color'
          ? collectColorSwatches(variant.colorSwatches, rawValue, paletteSwatches)
          : undefined;

      const existing = optionMap.get(optionValue);

      if (existing) {
        if (!existing.variantIds.includes(variantId)) {
          existing.variantIds.push(variantId);
        }
        if (swatches && swatches.length > 0) {
          const merged = collectColorSwatches(existing.swatches, existing.swatch, swatches);
          if (merged.length > 0) {
            existing.swatches = merged;
            [existing.swatch] = merged;
          }
        }
      } else {
        optionMap.set(optionValue, {
          value: optionValue,
          label: optionLabel ?? optionValue,
          variantIds: [variantId],
          swatch: swatches?.[0],
          swatches,
        });
      }
    });

    const variantColorSwatches = collectColorSwatches(
      variant.colorName,
      variant.colorKey,
      variant.colorSwatches,
      colorRawValues,
    );

    return {
      id: variantId,
      sku: variant.sku,
      priceModel,
      unitPrice,
      unitOfMeasure: normalizeUnit(variant.price?.unitOfMeasure ?? variant.inventory?.trackingUnit),
      finalPrice,
      barcode: variant.barcode,
      discountPercent,
      offerAmount: sitePrice.offer?.amount ?? undefined,
      offerLabel: sitePrice.offer?.label ?? undefined,
      offerStartsAt: sitePrice.offer?.startsAt
        ? new Date(sitePrice.offer.startsAt).toISOString()
        : undefined,
      offerEndsAt: sitePrice.offer?.endsAt
        ? new Date(sitePrice.offer.endsAt).toISOString()
        : undefined,
      inventoryQuantity,
      inventoryTrackingUnit: variant.inventory?.trackingUnit ?? 'unit',
      lowStockThreshold,
      minimumOrderQuantity: variant.minimumOrderQuantity ?? undefined,
      maximumOrderQuantity: variant.maximumOrderQuantity ?? undefined,
      colorKey: variant.colorKey ?? undefined,
      colorName: variant.colorName ?? undefined,
      colorSwatches: variantColorSwatches.length > 0 ? variantColorSwatches : undefined,
      colorFamily: variant.colorFamily ?? undefined,
      attributes,
      attributesSummary,
      attributeEntries,
      variantAttributeValues,
      media: mediaList,
      mediaThumbId: mediaThumbFileId ?? undefined,
      weightGramsPerUnit: (variant.inventory as { weightGramsPerUnit?: number } | undefined)
        ?.weightGramsPerUnit,
    };
  });
  variants.sort((a, b) => {
    const aStock = a.inventoryQuantity > 0 ? 1 : 0;
    const bStock = b.inventoryQuantity > 0 ? 1 : 0;
    if (aStock !== bStock) return bStock - aStock;
    return 0;
  });
  const variantAttributes: VariantAttributeDefinition[] = variantAttributeDefsRaw
    .map((attr) => {
      const options = Array.from(attributeOptionMaps.get(attr.key)?.values() ?? []);
      return {
        key: attr.key,
        label: attr.label ?? attr.key,
        kind: attr.kind,
        isColor: attr.kind === 'color',
        options,
      };
    })
    .filter((attribute) => attribute.options.length > 0);

  const hasInventory = variants.some((variant) => variant.inventoryQuantity > 0);

  const productObjectId = new Types.ObjectId(product._id);
  const activeVariantObjectIds = activeVariants.map((variant) => new Types.ObjectId(variant._id));
  const activeBarcodes = activeVariants
    .map((variant) => (typeof variant.barcode === 'string' ? variant.barcode.trim() : ''))
    .filter(Boolean);

  const [publishedReviews, reviewAggregates, dgkRows, snpRows, bslRows] = await Promise.all([
    ProductReviewModel.find({ productId: productObjectId, status: 'published' })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    // `publishedReviews` above is capped at 20, so anything derived from that
    // array under-counts a popular product. The star breakdown has to come from
    // the same full-collection aggregation the average and total do — `$facet`
    // gets both in one round trip.
    ProductReviewModel.aggregate([
      { $match: { productId: productObjectId, status: 'published' } },
      {
        $facet: {
          overall: [{ $group: { _id: null, average: { $avg: '$rating' }, total: { $sum: 1 } } }],
          byRating: [{ $group: { _id: '$rating', count: { $sum: 1 } } }],
        },
      },
    ]),
    DgkVariantModel.find({
      $or: [
        { variantId: { $in: activeVariantObjectIds } },
        ...(activeBarcodes.length ? [{ barcode: { $in: activeBarcodes } }] : []),
      ],
    })
      .select({
        vendorId: 1,
        quantity: 1,
        sellerReservation: 1,
        digikalaReservation: 1,
      })
      .lean(),
    SnapVariantModel.find({
      $or: [
        { variantId: { $in: activeVariantObjectIds } },
        ...(activeBarcodes.length ? [{ barcode: { $in: activeBarcodes } }] : []),
      ],
    })
      .select({ vendorId: 1, quantity: 1 })
      .lean(),
    BslVariantModel.find({
      $or: [
        { variantId: { $in: activeVariantObjectIds } },
        ...(activeBarcodes.length ? [{ barcode: { $in: activeBarcodes } }] : []),
      ],
    })
      .select({ vendorId: 1, quantity: 1 })
      .lean(),
  ]);

  const reviews: ProductReview[] = (publishedReviews ?? [])
    .map((review) => {
      const source: ProductReview['source'] = review.source === 'digikala' ? 'digikala' : 'site';
      const sourceMeta =
        review.sourceMeta && typeof review.sourceMeta === 'object'
          ? (review.sourceMeta as {
              buyer?: boolean;
              recommendation?: 'recommended' | 'not_recommended' | 'no_idea' | string;
              media?: unknown[];
            })
          : undefined;
      const comment = typeof review.comment === 'string' ? review.comment : undefined;
      const verifiedPurchase = source === 'site' || Boolean(sourceMeta?.buyer);
      const hasMedia = Array.isArray(sourceMeta?.media) && sourceMeta.media.length > 0;
      const helpfulCount =
        typeof review.helpfulCount === 'number' && review.helpfulCount > 0
          ? review.helpfulCount
          : 0;
      const helpfulScore =
        helpfulCount * 5 +
        (verifiedPurchase ? 10 : 0) +
        (comment ? Math.min(comment.length, 500) / 25 : 0) +
        (hasMedia ? 4 : 0) +
        (sourceMeta?.recommendation === 'recommended'
          ? 2
          : sourceMeta?.recommendation === 'not_recommended'
            ? 1
            : 0);

      return {
        id: toStringId(review._id) ?? '',
        rating: review.rating ?? 0,
        comment,
        author:
          typeof review.authorName === 'string' && review.authorName.trim()
            ? review.authorName.trim()
            : undefined,
        variantSummary:
          typeof review.variantSummary === 'string' ? review.variantSummary : undefined,
        createdAt:
          review.createdAt instanceof Date
            ? review.createdAt.toISOString()
            : new Date(review.createdAt).toISOString(),
        source,
        verifiedPurchase,
        hasMedia,
        recommendation: sourceMeta?.recommendation,
        helpfulScore,
        helpfulCount,
      };
    })
    .filter((review) => review.id);

  const facet = Array.isArray(reviewAggregates) ? reviewAggregates[0] : undefined;
  const overall = Array.isArray(facet?.overall) ? facet.overall[0] : undefined;
  const aggregateAverage = overall?.average;
  const aggregateTotal = overall?.total;

  // Star histogram, 1–5. Ratings outside that range (or null) are ignored rather
  // than bucketed, so the bars always add up to something a shopper can read.
  const ratingBreakdown: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (Array.isArray(facet?.byRating)) {
    facet.byRating.forEach((row: { _id?: unknown; count?: unknown }) => {
      const star = Math.round(Number(row?._id));
      const count = Number(row?.count);
      if (star >= 1 && star <= 5 && Number.isFinite(count)) {
        ratingBreakdown[star] = count;
      }
    });
  }
  const averageRating =
    typeof aggregateAverage === 'number'
      ? aggregateAverage
      : reviews.length > 0
        ? reviews.reduce((sum, review) => sum + (review.rating ?? 0), 0) / reviews.length
        : 0;
  const totalReviews = typeof aggregateTotal === 'number' ? aggregateTotal : reviews.length;
  const verifiedCount = reviews.filter((review) => review.verifiedPurchase).length;
  const withCommentCount = reviews.filter((review) => Boolean(review.comment?.trim())).length;
  const digikalaCount = reviews.filter((review) => review.source === 'digikala').length;
  const reviewSummary = await summarizeProductReviews({
    productId: toStringId(product._id) ?? '',
    productTitle: product.title ?? 'بدون عنوان',
    reviews,
  });

  const marketplaceAvailabilityMap = new Map<string, ProductMarketplaceAvailability>();
  const appendMarketplace = (
    service: ProductMarketplaceAvailability['service'],
    label: string,
    vendorId: string,
    stock: number,
    reserved = 0,
  ) => {
    const key = `${service}:${vendorId}`;
    const current = marketplaceAvailabilityMap.get(key);
    if (current) {
      current.stock += stock;
      current.reserved = (current.reserved ?? 0) + reserved;
      current.rows += 1;
      return;
    }
    marketplaceAvailabilityMap.set(key, {
      service,
      label,
      vendorId,
      stock,
      reserved: reserved > 0 ? reserved : undefined,
      rows: 1,
    });
  };

  dgkRows.forEach((row) => {
    const sellerReservation = normalizeMarketplaceStock(row.sellerReservation);
    const digikalaReservation = normalizeMarketplaceStock(row.digikalaReservation);
    appendMarketplace(
      'digikala',
      'دیجی‌کالا',
      String(row.vendorId ?? '-'),
      normalizeMarketplaceStock(row.quantity),
      sellerReservation || digikalaReservation ? sellerReservation + digikalaReservation : 0,
    );
  });
  snpRows.forEach((row) => {
    appendMarketplace(
      'snapp',
      'اسنپ‌شاپ',
      String(row.vendorId ?? '-'),
      normalizeMarketplaceStock(row.quantity),
    );
  });
  bslRows.forEach((row) => {
    appendMarketplace(
      'basalaam',
      'باسلام',
      String(row.vendorId ?? '-'),
      normalizeMarketplaceStock(row.quantity),
    );
  });
  const marketplaceAvailability = Array.from(marketplaceAvailabilityMap.values()).sort((a, b) =>
    a.label.localeCompare(b.label, 'fa'),
  );

  const rawDescription = product.description ?? undefined;
  const decodedDescription = rawDescription ? decodeHtmlEntities(rawDescription) : undefined;
  const descriptionHtml =
    decodedDescription && HTML_TAG_RE.test(decodedDescription)
      ? sanitizeRichHtml(decodedDescription)
      : undefined;

  const digikalaOfferMap = activeVariants.length
    ? await loadDigikalaOfferMap([{ _id: product._id, variants: activeVariants }])
    : new Map<string, ProductDigikalaOffer>();
  const digikalaOffer: ProductDigikalaOffer | undefined = digikalaOfferMap.get(
    toStringId(product._id) ?? '',
  );

  const priceHistory = (await getProductPriceHistory(product._id)) ?? undefined;
  const questions = await getAnsweredQuestions(product._id);

  return {
    id: toStringId(product._id) ?? '',
    slug: product.slug ?? slug,
    title: product.title ?? 'بدون عنوان',
    description: rawDescription,
    descriptionHtml,
    seoTitle: typeof product.seoTitle === 'string' ? product.seoTitle : undefined,
    seoDescription: typeof product.seoDescription === 'string' ? product.seoDescription : undefined,
    brand: product.brand ?? undefined,
    categories: categoryInfos,
    productTypeId,
    productTypeName: productType?.name ?? undefined,
    productAttributeEntries,
    variants,
    activeVariantCount: variants.length,
    hasInventory,
    colorAttributeLabel: colorAttribute?.label,
    sizeAttributeLabel: sizeAttribute?.label ?? sizeAttribute?.key,
    variantAttributes,
    guarantee: findRawGuarantee(product),
    deliveryEta: estimateDeliveryEta({ inStock: hasInventory }),
    videoUrl:
      typeof product.videoUrl === 'string' ? product.videoUrl.trim() || undefined : undefined,
    model3d: product.model3d?.mediaId
      ? {
          url: `/api/media/${toStringId(product.model3d.mediaId)}?type=original`,
          filename: product.model3d.filename,
          autoRotate: product.model3d.autoRotate !== false,
          initialRotation: Number(product.model3d.initialRotation ?? 20),
          backgroundColor: product.model3d.backgroundColor || '#F7F8FA',
          lightIntensity: Number(product.model3d.lightIntensity ?? 1.2),
        }
      : undefined,
    priceHistory,
    questions,
    reviews,
    reviewStats: {
      averageRating,
      total: totalReviews,
      verifiedCount,
      withCommentCount,
      digikalaCount,
      ratingBreakdown,
    },
    reviewSummary: reviewSummary ?? undefined,
    digikalaOffer,
    marketplaceAvailability,
  };
};

const loadProductDetailCached = cache(loadProductDetailUncached);

export async function loadProductDetail(slug: string): Promise<ProductDetailData | null> {
  return loadProductDetailCached(slug);
}
