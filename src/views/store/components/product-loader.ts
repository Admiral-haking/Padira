'use server';

import ProductModel, { type ProductDocument } from '@/business/model-access/catalog/Product';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED } from '@/config/padira';
import { effectiveUnitPrice } from '@/services/catalog/productService';
import { subtreeIds } from '@/services/catalog/categoryService';
import MediaModel from '@/business/model-access/media/Media';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import { connectMongoose } from '@/lib/mongoose';
import { unstable_cache } from 'next/cache';
import { TAGS } from '@/lib/cache';
import { currentSiteKey, scopedToSite } from '@/services/settings/siteScope';
import { resolveSitePrice, siteOfferExpr, sitePriceExpr } from '@/services/catalog/sitePricing';
import type { ProductCardProps } from '@/components/product';
import { Types, type PipelineStage } from 'mongoose';
import { parseOnSale, parsePriceRange, type RawSearchParams } from './search-params';
import { normalizeSearchText } from '@/utils/text';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';

const STORE_PAGE_SIZE = 24;

type AggregatedProduct = {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  brand?: string;
  activeVariants?: VariantProjection[];
  variants?: VariantProjection[];
  attrs?: Map<string, unknown> | Record<string, unknown>;
  minPrice?: number | null;
  maxPrice?: number | null;
  minPriceMissing?: number;
  createdAt?: Date;
  primaryMediaId?: Types.ObjectId;
  /** Specific categories the product sits in — not its ancestors. */
  categories?: Types.ObjectId[];
};

type VariantProjection = ProductDocument['variants'][number];

type DigikalaOffer = NonNullable<ProductCardProps['digikalaOffer']>;

type DigikalaOfferVariant = {
  _id?: unknown;
  barcode?: unknown;
  active?: boolean | null;
};

export type DigikalaOfferSourceProduct = {
  _id: Types.ObjectId | string;
  activeVariants?: DigikalaOfferVariant[];
  variants?: DigikalaOfferVariant[];
};

export type DigikalaOfferMap = Map<string, DigikalaOffer>;

type DigikalaOfferRow = {
  variantId?: Types.ObjectId | string | null;
  barcode?: string | null;
  dgkVariantId?: number | null;
  dgkProductId?: number | null;
  displayName?: string | null;
  imageUrl?: string | null;
  productUrl?: string | null;
  vendorId?: string | null;
  price?: number | null;
  promotionPrice?: number | null;
  referencePrice?: number | null;
};

type SortOption = 'newest' | 'expensive' | 'cheapest' | 'popular' | 'discount';

function variantIsSellable(variant: VariantProjection | undefined): boolean {
  return Boolean(
    variant &&
    variant.active !== false &&
    computeSellableQuantity({
      baseQuantity: getInventoryBaseQuantity(variant.inventory),
      reservations: getInventoryReservations(variant.inventory),
    }) > 0,
  );
}

function prioritizeSellableVariants<T extends VariantProjection>(variants: T[]): T[] {
  return [...variants].sort((a, b) => {
    const aStock = variantIsSellable(a) ? 1 : 0;
    const bStock = variantIsSellable(b) ? 1 : 0;
    if (aStock !== bStock) return bStock - aStock;
    return 0;
  });
}

type LoadStoreProductsContext = {
  activeCategoryId: string;
  productTypeIds: string[];
};

function singleValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function parsePage(value: string | string[] | undefined): number {
  const raw = singleValue(value);
  const parsed = raw ? Number(raw) : NaN;
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return Math.floor(parsed);
}

function parseSort(value: string | string[] | undefined): SortOption {
  const raw = singleValue(value);
  if (raw === 'expensive' || raw === 'cheapest' || raw === 'popular' || raw === 'discount') {
    return raw;
  }
  return 'newest';
}

function extractAttrFilters(params: RawSearchParams): Record<string, string[]> {
  const filters: Record<string, string[]> = {};
  Object.entries(params).forEach(([key, value]) => {
    if (!key.startsWith('attr.')) {
      return;
    }
    const attrKey = key.slice(5);
    const list = Array.isArray(value) ? value : value ? [value] : [];
    const sanitized = list.map((item) => `${item}`.trim()).filter((item) => item.length > 0);
    if (sanitized.length > 0) {
      filters[attrKey] = sanitized;
    }
  });
  return filters;
}

function buildQuery(
  searchParams: RawSearchParams,
  categoryIds: Types.ObjectId[] | undefined,
  options: {
    invalidCategory?: boolean;
    productTypeIds?: Types.ObjectId[];
  } = {},
): { query: Record<string, unknown>; searchTerm?: string } {
  const baseQuery: Record<string, unknown> = {
    status: 'active',
  };

  if (options.invalidCategory) {
    return { query: { ...baseQuery, _id: { $exists: false } } };
  }

  const query: Record<string, unknown> = { ...baseQuery };

  if (options.productTypeIds && options.productTypeIds.length > 0) {
    query.productTypeId =
      options.productTypeIds.length === 1
        ? options.productTypeIds[0]
        : { $in: options.productTypeIds };
  }

  if (categoryIds && categoryIds.length > 0) {
    query.categories = { $in: categoryIds };
  }

  const searchTerm = normalizeSearchText(singleValue(searchParams.q));
  if (searchTerm) {
    query.$text = { $search: searchTerm };
  }

  const attrFilters = extractAttrFilters(searchParams);
  const andFilters: Record<string, unknown>[] = [];

  Object.entries(attrFilters).forEach(([key, values]) => {
    if (values.length === 0) {
      return;
    }
    if (key === 'color') {
      andFilters.push({
        $or: [{ 'variants.colorKey': { $in: values } }, { [`attrs.${key}`]: { $in: values } }],
      });
      return;
    }
    if (key === 'colorFamily') {
      andFilters.push({
        $or: [{ 'variants.colorFamily': { $in: values } }, { [`attrs.${key}`]: { $in: values } }],
      });
      return;
    }
    if (key === 'size') {
      andFilters.push({
        $or: [
          values.length > 1
            ? { [`attrs.${key}`]: { $in: values } }
            : { [`attrs.${key}`]: values[0] },
          {
            variants: {
              $elemMatch: {
                active: true,
                attributeValues: {
                  $elemMatch: {
                    key,
                    value: values.length > 1 ? { $in: values } : values[0],
                  },
                },
              },
            },
          },
        ],
      });
      return;
    }
    if (values.length > 1) {
      query[`attrs.${key}`] = { $in: values };
    } else {
      [query[`attrs.${key}`]] = values;
    }
  });

  if (andFilters.length > 0) {
    query.$and = [...((query.$and as Record<string, unknown>[]) ?? []), ...andFilters];
  }

  return { query, searchTerm };
}

// Compute stages: derive active variants, price range and inventory total, then
// drop products that have no in-stock active variants so out-of-stock items
// ("عدم موجودی") never appear in store listings.
function buildComputeStages(
  siteKey: string = currentSiteKey(),
  { requireInStock = true }: { requireInStock?: boolean } = {},
): PipelineStage[] {
  // Price/discount are resolved per storefront — the grid must show and sort by the
  // same number the product page charges. See services/catalog/sitePricing.ts.
  const priceExpr = sitePriceExpr(siteKey);
  const offerExpr = siteOfferExpr(siteKey);

  return [
    {
      $addFields: {
        activeVariants: {
          $filter: {
            input: '$variants',
            as: 'variant',
            cond: {
              $and: [{ $eq: ['$$variant.active', true] }],
            },
          },
        },
      },
    },
    {
      $addFields: {
        minPrice: {
          $min: {
            $map: {
              input: '$activeVariants',
              as: 'variant',
              in: priceExpr,
            },
          },
        },
        maxPrice: {
          $max: {
            $map: {
              input: '$activeVariants',
              as: 'variant',
              in: priceExpr,
            },
          },
        },
        inventoryTotal: {
          $sum: {
            $map: {
              input: '$activeVariants',
              as: 'variant',
              in: {
                $max: [
                  0,
                  {
                    $subtract: [
                      {
                        $ifNull: [
                          '$$variant.inventory.baseQuantity',
                          { $ifNull: ['$$variant.inventory.quantity', 0] },
                        ],
                      },
                      {
                        $sum: {
                          $map: {
                            input: {
                              $objectToArray: { $ifNull: ['$$variant.inventory.reservations', {}] },
                            },
                            as: 'reservation',
                            in: { $ifNull: ['$$reservation.v', 0] },
                          },
                        },
                      },
                    ],
                  },
                ],
              },
            },
          },
        },
        maxDiscountPercent: {
          $max: {
            $map: {
              input: '$activeVariants',
              as: 'variant',
              in: {
                $let: {
                  vars: { sitePrice: priceExpr, siteOffer: offerExpr },
                  in: {
                    $cond: [
                      {
                        $and: [{ $gt: ['$$sitePrice', 0] }, { $gt: ['$$siteOffer', 0] }],
                      },
                      {
                        $round: [
                          {
                            $multiply: [
                              {
                                $divide: [
                                  { $subtract: ['$$sitePrice', '$$siteOffer'] },
                                  '$$sitePrice',
                                ],
                              },
                              100,
                            ],
                          },
                          0,
                        ],
                      },
                      0,
                    ],
                  },
                },
              },
            },
          },
        },
      },
    },
    {
      $addFields: {
        minPriceMissing: {
          $cond: [{ $ifNull: ['$minPrice', false] }, 0, 1],
        },
      },
    },
    // Listings drop out-of-stock products entirely. Lookups by id (wishlist,
    // recently viewed) must NOT: a saved or previously-viewed product silently
    // vanishing is worse than showing it marked ناموجود.
    ...(requireInStock ? ([{ $match: { inventoryTotal: { $gt: 0 } } }] as PipelineStage[]) : []),
  ];
}

/**
 * `$match` stages for the price range and sale-only filters.
 *
 * Both read fields produced by `buildComputeStages`, so these must be appended
 * after it. A product matches a price bound on its cheapest active variant
 * (`minPrice`) — the same number the card displays — so filtering by "up to X"
 * keeps anything a shopper could actually buy for X.
 */
function buildRangeFilterStages(searchParams: RawSearchParams): PipelineStage[] {
  const { min, max } = parsePriceRange(searchParams);
  const stages: PipelineStage[] = [];

  if (min !== undefined || max !== undefined) {
    const bounds: Record<string, number> = {};
    if (min !== undefined) bounds.$gte = min;
    if (max !== undefined) bounds.$lte = max;
    stages.push({ $match: { minPrice: bounds } });
  }

  if (parseOnSale(searchParams)) {
    stages.push({ $match: { maxDiscountPercent: { $gt: 0 } } });
  }

  return stages;
}

function buildSortStage(sort: SortOption, hasSearch: boolean): PipelineStage {
  if (hasSearch) {
    return {
      $sort: {
        textScore: { $meta: 'textScore' },
        createdAt: -1,
      } as PipelineStage.Sort['$sort'],
    };
  }

  if (sort === 'expensive') {
    return { $sort: { minPriceMissing: 1, minPrice: -1, createdAt: -1 } };
  }

  if (sort === 'cheapest') {
    return { $sort: { minPriceMissing: 1, minPrice: 1, createdAt: -1 } };
  }

  if (sort === 'discount') {
    return { $sort: { maxDiscountPercent: -1, minPriceMissing: 1, minPrice: 1, createdAt: -1 } };
  }

  if (sort === 'popular') {
    return { $sort: { popularity: -1, createdAt: -1 } };
  }

  return { $sort: { createdAt: -1 } };
}

function toPlainAttrs(
  value: Map<string, unknown> | Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!value) {
    return {};
  }
  if (value instanceof Map) {
    return Object.fromEntries(value.entries());
  }
  return value;
}

function valueToIdString(value: unknown): string | undefined {
  if (value instanceof Types.ObjectId) {
    return value.toString();
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (value && typeof (value as { toString?: () => string }).toString === 'function') {
    const next = (value as { toString: () => string }).toString();
    return next && next !== '[object Object]' ? next : undefined;
  }
  return undefined;
}

function cleanString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function getOfferSourceVariants(product: DigikalaOfferSourceProduct): DigikalaOfferVariant[] {
  const activeVariants = Array.isArray(product.activeVariants) ? product.activeVariants : [];
  if (activeVariants.length > 0) {
    return activeVariants;
  }
  return (Array.isArray(product.variants) ? product.variants : []).filter(
    (variant) => variant?.active !== false,
  );
}

function normalizeDigikalaUrl(value: unknown, dgkProductId: unknown): string | undefined {
  const raw = cleanString(value);
  if (raw?.startsWith('http://') || raw?.startsWith('https://')) {
    return raw;
  }
  if (raw?.startsWith('/')) {
    return `https://www.digikala.com${raw}`;
  }

  const productId = Number(dgkProductId);
  if (Number.isFinite(productId) && productId > 0) {
    return `https://www.digikala.com/product/dkp-${Math.floor(productId)}`;
  }

  return undefined;
}

function normalizeImageUrl(value: unknown): string | undefined {
  const raw = cleanString(value);
  if (!raw) {
    return undefined;
  }
  if (raw.startsWith('//')) {
    return `https:${raw}`;
  }
  return raw;
}

function rowToDigikalaOffer(row: DigikalaOfferRow): DigikalaOffer | null {
  const price = Math.max(0, Number(row.price ?? 0) || 0);
  const promotionPrice = Number(row.promotionPrice ?? Number.NaN);
  const finalPrice =
    Number.isFinite(promotionPrice) && promotionPrice > 0 && promotionPrice < price
      ? promotionPrice
      : price;

  if (!Number.isFinite(finalPrice) || finalPrice <= 0) {
    return null;
  }

  const referencePrice = Number(row.referencePrice ?? Number.NaN);
  const originalPrice =
    Number.isFinite(referencePrice) && referencePrice > finalPrice
      ? referencePrice
      : price > finalPrice
        ? price
        : undefined;
  const productUrl = normalizeDigikalaUrl(row.productUrl, row.dgkProductId);
  if (!productUrl) {
    return null;
  }

  const discountPercent =
    originalPrice && originalPrice > finalPrice
      ? Math.round(((originalPrice - finalPrice) / originalPrice) * 100)
      : undefined;

  return {
    productUrl,
    imageUrl: normalizeImageUrl(row.imageUrl),
    title: cleanString(row.displayName),
    finalPrice,
    originalPrice,
    discountPercent,
    vendorId: cleanString(row.vendorId),
  };
}

function isBetterDigikalaOffer(candidate: DigikalaOffer, current: DigikalaOffer | undefined) {
  if (!current) {
    return true;
  }
  const candidateHasDiscount = Boolean(
    candidate.originalPrice && candidate.originalPrice > candidate.finalPrice,
  );
  const currentHasDiscount = Boolean(
    current.originalPrice && current.originalPrice > current.finalPrice,
  );
  if (candidateHasDiscount !== currentHasDiscount) {
    return candidateHasDiscount;
  }
  if ((candidate.discountPercent ?? 0) !== (current.discountPercent ?? 0)) {
    return (candidate.discountPercent ?? 0) > (current.discountPercent ?? 0);
  }
  return candidate.finalPrice < current.finalPrice;
}

function addRowToMap(
  map: Map<string, DigikalaOfferRow[]>,
  key: string | undefined,
  row: DigikalaOfferRow,
) {
  if (!key) {
    return;
  }
  const list = map.get(key);
  if (list) {
    list.push(row);
  } else {
    map.set(key, [row]);
  }
}

export async function loadDigikalaOfferMap(
  products: DigikalaOfferSourceProduct[],
): Promise<DigikalaOfferMap> {
  if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) return new Map();

  const productKeys = new Map<string, { variantIds: Set<string>; barcodes: Set<string> }>();
  const variantIds = new Set<string>();
  const barcodes = new Set<string>();

  products.forEach((product) => {
    const productId = valueToIdString(product._id);
    if (!productId) {
      return;
    }

    const keys = { variantIds: new Set<string>(), barcodes: new Set<string>() };
    getOfferSourceVariants(product).forEach((variant) => {
      const variantId = valueToIdString(variant?._id);
      const barcode = cleanString(variant?.barcode);
      if (variantId && Types.ObjectId.isValid(variantId)) {
        keys.variantIds.add(variantId);
        variantIds.add(variantId);
      }
      if (barcode) {
        keys.barcodes.add(barcode);
        barcodes.add(barcode);
      }
    });

    if (keys.variantIds.size > 0 || keys.barcodes.size > 0) {
      productKeys.set(productId, keys);
    }
  });

  const conditions: Record<string, unknown>[] = [];
  if (variantIds.size > 0) {
    conditions.push({
      variantId: { $in: Array.from(variantIds).map((id) => new Types.ObjectId(id)) },
    });
  }
  if (barcodes.size > 0) {
    conditions.push({ barcode: { $in: Array.from(barcodes) } });
  }
  if (conditions.length === 0) {
    return new Map();
  }

  let rows: DigikalaOfferRow[] = [];
  try {
    rows = await DgkVariantModel.find({ active: { $ne: false }, $or: conditions })
      .select({
        variantId: 1,
        barcode: 1,
        dgkVariantId: 1,
        dgkProductId: 1,
        displayName: 1,
        imageUrl: 1,
        productUrl: 1,
        vendorId: 1,
        price: 1,
        promotionPrice: 1,
        referencePrice: 1,
      })
      .lean<DigikalaOfferRow[]>();
  } catch (error) {
    console.error('digikala offer load failed', error);
    return new Map();
  }

  const rowsByVariantId = new Map<string, DigikalaOfferRow[]>();
  const rowsByBarcode = new Map<string, DigikalaOfferRow[]>();
  rows.forEach((row) => {
    addRowToMap(rowsByVariantId, valueToIdString(row.variantId), row);
    addRowToMap(rowsByBarcode, cleanString(row.barcode), row);
  });

  const result: DigikalaOfferMap = new Map();
  productKeys.forEach((keys, productId) => {
    const candidates = new Map<string, DigikalaOfferRow>();
    keys.variantIds.forEach((variantId) => {
      rowsByVariantId.get(variantId)?.forEach((row) => {
        candidates.set(`${row.vendorId ?? '-'}:${row.dgkVariantId ?? variantId}`, row);
      });
    });
    keys.barcodes.forEach((barcode) => {
      rowsByBarcode.get(barcode)?.forEach((row) => {
        candidates.set(`${row.vendorId ?? '-'}:${row.dgkVariantId ?? barcode}`, row);
      });
    });

    let selected: DigikalaOffer | undefined;
    candidates.forEach((row) => {
      const offer = rowToDigikalaOffer(row);
      if (offer && isBetterDigikalaOffer(offer, selected)) {
        selected = offer;
      }
    });

    if (selected) {
      result.set(productId, selected);
    }
  });

  return result;
}

export async function formatFinalProduct(
  product: AggregatedProduct,
  mediaMap: Map<
    string,
    {
      originalId?: Types.ObjectId;
      mobileId?: Types.ObjectId;
      thumbId?: Types.ObjectId;
    }
  >,
  digikalaOfferMap?: DigikalaOfferMap,
): Promise<ProductCardProps> {
  const variants = prioritizeSellableVariants(
    Array.isArray(product.activeVariants) ? product.activeVariants : [],
  );
  const priceVariants = variants.some(variantIsSellable)
    ? variants.filter(variantIsSellable)
    : variants;
  const now = new Date();
  let selectedFinalPrice = Number.POSITIVE_INFINITY;
  let selectedBasePrice: number | undefined;
  let selectedDiscountPercent: number | undefined;
  let inventoryTotal = 0;

  variants.forEach((variant) => {
    const quantity = computeSellableQuantity({
      baseQuantity: getInventoryBaseQuantity(variant?.inventory),
      reservations: getInventoryReservations(variant?.inventory),
    });
    if (!Number.isNaN(quantity)) {
      inventoryTotal += quantity;
    }
  });

  priceVariants.forEach((variant) => {
    // Base price AND offer must come from the same per-site resolution as the final
    // price, or the struck-through "was" price shows the other store's number.
    const sitePrice = resolveSitePrice(variant);
    const basePrice = Number(sitePrice.amount ?? Number.NaN);
    const finalPrice = effectiveUnitPrice(variant, now);
    if (Number.isNaN(basePrice)) {
      return;
    }
    if (finalPrice < selectedFinalPrice) {
      selectedFinalPrice = finalPrice;
      selectedBasePrice = basePrice;
      if (sitePrice.offer && finalPrice < basePrice && basePrice > 0) {
        selectedDiscountPercent = Math.round(((basePrice - finalPrice) / basePrice) * 100);
      } else {
        selectedDiscountPercent = undefined;
      }
    }
  });

  if (!Number.isFinite(selectedFinalPrice)) {
    selectedFinalPrice = product.minPrice ?? 0;
  }

  const attrs = toPlainAttrs(product.attrs);
  const sizesRaw = attrs.size;
  const sizes: string[] = Array.isArray(sizesRaw)
    ? sizesRaw.map((item) => `${item}`).filter((item) => item.length > 0)
    : typeof sizesRaw === 'string'
      ? [sizesRaw]
      : [];

  const colorEntries = variants
    .filter((variant) => Array.isArray(variant.colorSwatches) && variant.colorSwatches.length > 0)
    .map((variant) => ({
      key: variant.colorKey ?? variant.sku,
      swatches: variant.colorSwatches ?? [],
    }));
  const uniqueColors = Array.from(
    new Map(colorEntries.map((entry) => [entry.key, entry])).values(),
  );
  const cardColors = uniqueColors
    .flatMap((entry) => entry.swatches)
    .filter((swatch): swatch is string => typeof swatch === 'string' && swatch.trim().length > 0)
    .slice(0, 8);

  const primaryVariantWithMedia =
    variants.find(
      (variant) =>
        variantIsSellable(variant) &&
        Array.isArray(variant.mediaIds) &&
        variant.mediaIds.length > 0,
    ) ?? variants.find((variant) => Array.isArray(variant.mediaIds) && variant.mediaIds.length > 0);
  const primaryMediaId = primaryVariantWithMedia?.mediaIds?.[0]?.toString();
  // Use the non-cropped 1280px media variant. The old 320px square thumb was
  // visibly soft on retina screens and permanently cropped tall product photos.
  const imageUrl = primaryMediaId ? `/api/media/${primaryMediaId}?type=mobile` : undefined;

  return {
    id: product._id.toString(),
    slug: product.slug,
    title: product.title,
    finalPrice: selectedFinalPrice,
    originalPrice:
      selectedBasePrice && selectedFinalPrice < selectedBasePrice ? selectedBasePrice : undefined,
    discountPercent: selectedDiscountPercent,
    inStock: inventoryTotal > 0,
    stockCount: inventoryTotal,
    imageUrl,
    colors: cardColors,
    sizes,
    digikalaOffer: digikalaOfferMap?.get(product._id.toString()),
    categoryIds: Array.isArray(product.categories)
      ? product.categories.map((id) => `${id}`).filter(Boolean)
      : undefined,
    brand:
      typeof product.brand === 'string' && product.brand.trim() ? product.brand.trim() : undefined,
  };
}

async function loadStoreProductsUncached(
  searchParams: RawSearchParams,
  context: LoadStoreProductsContext,
) {
  await connectMongoose();

  const sort = parseSort(searchParams.sort);
  const page = parsePage(searchParams.page);

  const { activeCategoryId, productTypeIds } = context;
  let categoryIds: Types.ObjectId[] | undefined;
  let invalidCategory = false;
  if (Types.ObjectId.isValid(activeCategoryId)) {
    try {
      categoryIds = await subtreeIds(activeCategoryId);
    } catch {
      invalidCategory = true;
    }
  } else {
    invalidCategory = true;
  }

  const productTypeObjectIds = Array.isArray(productTypeIds)
    ? productTypeIds
        .map((id) => (Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null))
        .filter((id): id is Types.ObjectId => id !== null)
    : [];

  const { query, searchTerm } = buildQuery(searchParams, categoryIds, {
    invalidCategory,
    productTypeIds: productTypeObjectIds,
  });
  const hasSearch = typeof searchTerm === 'string' && searchTerm.length > 0;

  // Base stages shared by both the count and data queries. The inventory filter
  // lives inside the compute stages, so the total must also be computed through
  // the aggregation (countDocuments would over-count out-of-stock products).
  // `scopedToSite` restricts the listing to products visible on the current site.
  const baseStages: PipelineStage[] = [{ $match: scopedToSite(query) }];
  if (hasSearch) {
    baseStages.push({ $addFields: { textScore: { $meta: 'textScore' } } });
  }
  baseStages.push(...buildComputeStages());
  // Price/sale filters run AFTER the compute stages because they read fields those
  // stages derive (`minPrice`, `maxDiscountPercent`). They join `baseStages` so the
  // count and the page agree — filtering only the page would print a total that
  // does not match the rows, and paginate over the wrong set.
  baseStages.push(...buildRangeFilterStages(searchParams));

  const countResult = (await ProductModel.aggregate([
    ...baseStages,
    { $count: 'total' },
  ])) as Array<{ total: number }>;
  const total = countResult[0]?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / STORE_PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), pages);
  const skip = (currentPage - 1) * STORE_PAGE_SIZE;

  const pipeline: PipelineStage[] = [
    ...baseStages,
    ...(sort === 'popular'
      ? [
          {
            $lookup: {
              from: 'invoices',
              let: { id: '$_id' },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $in: ['$$id', '$lines.productId'],
                    },
                  },
                },
                { $count: 'count' },
              ],
              as: 'popularityRows',
            },
          },
          {
            $addFields: {
              popularity: {
                $ifNull: [{ $arrayElemAt: ['$popularityRows.count', 0] }, 0],
              },
            },
          },
        ]
      : []),
    buildSortStage(sort, hasSearch),
    { $skip: skip },
    { $limit: STORE_PAGE_SIZE },
  ];

  const aggregated = (await ProductModel.aggregate(pipeline)) as AggregatedProduct[];

  const mediaIds = new Set<string>();
  aggregated.forEach((product) => {
    const variants = Array.isArray(product.activeVariants) ? product.activeVariants : [];
    variants.forEach((variant) => {
      if (!Array.isArray(variant.mediaIds) || variant.mediaIds.length === 0) {
        return;
      }
      const mediaId = variant.mediaIds[0];
      if (mediaId instanceof Types.ObjectId) {
        mediaIds.add(mediaId.toString());
      } else if (typeof mediaId === 'string') {
        mediaIds.add(mediaId);
      }
    });
  });

  let mediaMap = new Map<
    string,
    {
      originalId?: Types.ObjectId;
      mobileId?: Types.ObjectId;
      thumbId?: Types.ObjectId;
    }
  >();
  if (mediaIds.size > 0) {
    const idsToFetch = Array.from(mediaIds)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
    if (idsToFetch.length > 0) {
      const docs = await MediaModel.find({ _id: { $in: idsToFetch } })
        .select({ originalId: 1, mobileId: 1, thumbId: 1 })
        .lean();
      mediaMap = new Map(
        docs.map((doc) => {
          const key = doc._id instanceof Types.ObjectId ? doc._id.toString() : `${doc._id}`;
          return [key, doc];
        }),
      );
    }
  }

  const digikalaOfferMap = await loadDigikalaOfferMap(aggregated);

  const products: ProductCardProps[] = await Promise.all(
    aggregated.map(
      async (product) => await formatFinalProduct(product, mediaMap, digikalaOfferMap),
    ),
  );

  return {
    products,
    total,
    pages,
    currentPage,
    pageSize: STORE_PAGE_SIZE,
  };
}

/** کلید کش پایدار از پارامترهای جستجو: مرتب‌شده و بدون مقادیر خالی، تا ترتیب
 *  کلیدهای آبجکت باعث کش‌های تکراری برای یک URL یکسان نشود. */
function storeProductsCacheKey(searchParams: RawSearchParams): string {
  const entries: [string, string][] = [];
  Object.keys(searchParams)
    .sort()
    .forEach((key) => {
      const value = searchParams[key];
      const values = (Array.isArray(value) ? value : [value])
        .map((entry) => `${entry ?? ''}`.trim())
        .filter((entry) => entry.length > 0)
        .sort();
      values.forEach((entry) => entries.push([key, entry]));
    });
  return JSON.stringify(entries);
}

/**
 * دو aggregation سنگین این ماژول (شمارش + صفحه) قبلاً در هر بازدیدِ صفحه
 * دسته‌بندی اجرا می‌شد و پاسخ سرور را چند ثانیه‌ای می‌کرد. کش ۶۰ ثانیه‌ای با
 * تگ‌های catalog/product:list تازگی موجودی و قیمت را حفظ می‌کند و بار DB را
 * برای بازدیدهای تکراری (و خزنده‌ها) حذف می‌کند.
 */
export async function loadStoreProducts(
  searchParams: RawSearchParams,
  context: LoadStoreProductsContext,
) {
  // اتصال بیرون از مرز کش برقرار می‌شود — همان دلیلی که در lib/cache.ts توضیح
  // داده شده: روی cache hit بدنه اجرا نمی‌شود و اتصال ماندگار لازم است.
  await connectMongoose();
  const cached = unstable_cache(
    () => loadStoreProductsUncached(searchParams, context),
    [
      'store-products-v1',
      context.activeCategoryId,
      JSON.stringify(context.productTypeIds ?? []),
      storeProductsCacheKey(searchParams),
    ],
    { tags: [TAGS.CATALOG, TAGS.PRODUCT_LIST], revalidate: 60 },
  );
  return cached();
}

/**
 * Loads `ProductCardProps` for an explicit set of product ids, preserving the
 * caller's order.
 *
 * Shared by the wishlist and recently-viewed endpoints, which both start from a
 * list of ids rather than a query. `scopedToSite` matters here as much as in the
 * listing: پادیرا and پادیرا share one catalog, so an unscoped lookup by id
 * can hand back a product the current storefront does not sell.
 */
export async function loadProductCardsByIds(ids: string[]): Promise<ProductCardProps[]> {
  const validIds = ids.filter((id) => Types.ObjectId.isValid(id));
  if (validIds.length === 0) return [];

  await connectMongoose();
  // Must go through the aggregation, not `find()`: `formatFinalProduct` reads
  // `activeVariants` and `minPrice`, which only `buildComputeStages` derives. A
  // plain lean() document has neither, and every card comes back priced 0 and
  // out of stock.
  const productsRaw = (await ProductModel.aggregate([
    {
      $match: scopedToSite({
        _id: { $in: validIds.map((id) => new Types.ObjectId(id)) },
        status: 'active',
      }),
    },
    ...buildComputeStages(undefined, { requireInStock: false }),
  ])) as AggregatedProduct[];

  const mediaIds = new Set<string>();
  productsRaw.forEach((product) => {
    const candidate = product as unknown as {
      activeVariants?: { mediaIds?: unknown[] }[];
      variants?: { mediaIds?: unknown[] }[];
    };
    const variants = candidate.activeVariants ?? candidate.variants ?? [];
    variants.forEach((variant) => {
      const first = Array.isArray(variant.mediaIds) ? variant.mediaIds[0] : undefined;
      if (first) mediaIds.add(String(first));
    });
  });

  let mediaMap = new Map<
    string,
    { originalId?: Types.ObjectId; mobileId?: Types.ObjectId; thumbId?: Types.ObjectId }
  >();
  if (mediaIds.size > 0) {
    const docs = await MediaModel.find({
      _id: { $in: Array.from(mediaIds).map((id) => new Types.ObjectId(id)) },
    })
      .select({ originalId: 1, mobileId: 1, thumbId: 1 })
      .lean();
    mediaMap = new Map(docs.map((doc) => [String(doc._id), doc]));
  }

  const digikalaOfferMap = await loadDigikalaOfferMap(productsRaw as never);
  const byId = new Map<string, ProductCardProps>();
  await Promise.all(
    productsRaw.map(async (product) => {
      const formatted = await formatFinalProduct(product as never, mediaMap, digikalaOfferMap);
      byId.set(formatted.id, formatted);
    }),
  );

  // Caller order is meaningful (most-recent-first for recently viewed).
  return validIds
    .map((id) => byId.get(id))
    .filter((item): item is ProductCardProps => Boolean(item));
}
