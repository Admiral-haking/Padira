import { type ProductCardProps } from '@/components/product';
import ProductModel, {
  type ProductDocument,
  type VariantSchema,
} from '@/business/model-access/catalog/Product';
import { effectiveUnitPrice } from '@/services/catalog/productService';
import { resolveSitePrice } from '@/services/catalog/sitePricing';
import MediaModel from '@/business/model-access/media/Media';
import { connectMongoose } from '@/lib/mongoose';
import {
  loadDigikalaOfferMap,
  type DigikalaOfferMap,
} from '@/views/store/components/product-loader';
import { coPurchasedProductIds } from '@/services/catalog/recommendationService';
import { Stack } from '@mui/material';
import { Types } from 'mongoose';
import { scopedToSite } from '@/services/settings/siteScope';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';
import type { ProductDetailData } from '../data';
import { PDP_SECTION_GAP } from '../pdp-tokens';
import ProductSuggestionGrid from './ProductSuggestionGrid';

/** Cards per row at the widest breakpoint — the grid is `md: 3` (12/3). */
const ROW_SIZE = 4;
// Pull enough candidates that promoting the cheaper picks out of the similar
// grid still leaves two full rows behind.
const SIMILAR_LIMIT = 12;
const CHEAPER_LIMIT = ROW_SIZE;
/** Keep the recommendation rail useful without turning the PDP into a catalog page. */
const MAX_FEATURED_RECOMMENDATIONS = ROW_SIZE;

const RECOMMENDATION_COPY = {
  cheaperTitle: 'جایگزین‌های اقتصادی‌تر',
  similarTitle: 'محصولات مشابه',
};

type LeanVariant = VariantSchema & {
  mediaIds?: (Types.ObjectId | string)[];
};

type SimilarProductDoc = {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  variants: LeanVariant[];
  attrs?: ProductDocument['attrs'];
};

type MediaProjection = {
  _id: Types.ObjectId;
  originalId?: Types.ObjectId;
  mobileId?: Types.ObjectId;
  thumbId?: Types.ObjectId;
};

function toPlainAttrs(value: SimilarProductDoc['attrs']): Record<string, unknown> {
  if (!value) {
    return {};
  }
  if (value instanceof Map) {
    return Object.fromEntries(value.entries());
  }
  return value as Record<string, unknown>;
}

function formatSimilarProduct(
  product: SimilarProductDoc,
  mediaMap: Map<string, MediaProjection>,
  now: Date,
  digikalaOfferMap?: DigikalaOfferMap,
): ProductCardProps | null {
  const variants = Array.isArray(product.variants)
    ? product.variants.filter((variant) => variant?.active)
    : [];
  if (variants.length === 0) {
    return null;
  }

  let selectedFinalPrice = Number.POSITIVE_INFINITY;
  let selectedBasePrice: number | undefined;
  let selectedDiscountPercent: number | undefined;
  let inventoryTotal = 0;

  variants.forEach((variant) => {
    const sitePrice = resolveSitePrice(variant as ProductDocument['variants'][number]);
    const basePrice = Number(sitePrice.amount ?? Number.NaN);
    const finalPrice = effectiveUnitPrice(variant as ProductDocument['variants'][number], now);
    const quantity = computeSellableQuantity({
      baseQuantity: getInventoryBaseQuantity(variant?.inventory),
      reservations: getInventoryReservations(variant?.inventory),
    });
    if (Number.isFinite(quantity)) {
      inventoryTotal += quantity;
    }
    if (Number.isNaN(basePrice)) {
      return;
    }
    if (finalPrice < selectedFinalPrice) {
      selectedFinalPrice = finalPrice;
      selectedBasePrice = basePrice;
      if (sitePrice.offer && finalPrice < basePrice) {
        const discount = sitePrice.offer.amount ?? 0;
        if (discount > 0 && basePrice > 0) {
          selectedDiscountPercent = Math.round((discount / basePrice) * 100);
        } else {
          selectedDiscountPercent = undefined;
        }
      } else {
        selectedDiscountPercent = undefined;
      }
    }
  });

  if (!Number.isFinite(selectedFinalPrice)) {
    return null;
  }

  const attrs = toPlainAttrs(product.attrs);
  const sizesRaw = attrs.size;
  const sizes = Array.isArray(sizesRaw)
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
  ).slice(0, 4);

  let imageUrl: string | undefined;
  const mediaSourceVariant = variants.find(
    (variant) => Array.isArray(variant.mediaIds) && variant.mediaIds.length > 0,
  );
  if (mediaSourceVariant?.mediaIds && mediaSourceVariant.mediaIds.length > 0) {
    const primaryMediaId = mediaSourceVariant.mediaIds[0];
    const key =
      primaryMediaId instanceof Types.ObjectId ? primaryMediaId.toString() : `${primaryMediaId}`;
    const media = mediaMap.get(key);
    const imageId = media?.thumbId ?? media?.mobileId ?? media?.originalId;
    if (imageId) {
      imageUrl = `/api/media/${imageId.toString()}`;
    }
  }

  return {
    id: product._id.toString(),
    slug: product.slug,
    title: product.title,
    finalPrice: selectedFinalPrice,
    originalPrice:
      selectedBasePrice && selectedFinalPrice < selectedBasePrice ? selectedBasePrice : undefined,
    discountPercent: selectedDiscountPercent,
    inStock: inventoryTotal > 0,
    imageUrl,
    colors: uniqueColors
      .flatMap((item) => item.swatches)
      .filter((swatch): swatch is string => typeof swatch === 'string' && swatch.trim().length > 0)
      .slice(0, 8),
    sizes,
    digikalaOffer: digikalaOfferMap?.get(product._id.toString()),
  };
}

async function loadSimilarProducts(product: ProductDetailData): Promise<ProductCardProps[]> {
  const categoryIds = (product.categories ?? [])
    .map((category) =>
      Types.ObjectId.isValid(category.id) ? new Types.ObjectId(category.id) : undefined,
    )
    .filter((id): id is Types.ObjectId => Boolean(id));
  const productTypeId =
    product.productTypeId && Types.ObjectId.isValid(product.productTypeId)
      ? new Types.ObjectId(product.productTypeId)
      : undefined;

  if (categoryIds.length === 0 && !productTypeId) {
    return [];
  }

  await connectMongoose();

  const baseQuery: Record<string, unknown> = {
    status: 'active',
    slug: { $ne: product.slug },
  };

  const similarityFilters: Record<string, unknown>[] = [];
  if (categoryIds.length > 0) {
    similarityFilters.push({ categories: { $in: categoryIds } });
  }
  if (productTypeId) {
    similarityFilters.push({ productTypeId });
  }

  if (similarityFilters.length > 0) {
    baseQuery.$or = similarityFilters;
  }

  const rawProducts = await ProductModel.find(scopedToSite(baseQuery))
    .select({
      slug: 1,
      title: 1,
      variants: 1,
      attrs: 1,
      createdAt: 1,
    })
    .sort({ createdAt: -1 })
    .limit(SIMILAR_LIMIT * 3)
    .lean<any[]>();

  if (rawProducts.length === 0) {
    return [];
  }

  const mediaIds = new Set<string>();
  rawProducts.forEach((doc) => {
    doc.variants?.forEach((variant: any) => {
      if (!Array.isArray(variant.mediaIds) || variant.mediaIds.length === 0) {
        return;
      }
      const mediaId = variant.mediaIds[0];
      if (mediaId instanceof Types.ObjectId) {
        mediaIds.add(mediaId.toString());
      } else if (typeof mediaId === 'string' && mediaId.trim().length > 0) {
        mediaIds.add(mediaId);
      }
    });
  });

  let mediaMap = new Map<string, MediaProjection>();
  if (mediaIds.size > 0) {
    const idsToFetch = Array.from(mediaIds)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
    if (idsToFetch.length > 0) {
      const docs = (await MediaModel.find({ _id: { $in: idsToFetch } })
        .select({ originalId: 1, mobileId: 1, thumbId: 1 })
        .lean()) as MediaProjection[];
      mediaMap = new Map(docs.map((doc) => [doc._id.toString(), doc]));
    }
  }

  const digikalaOfferMap = await loadDigikalaOfferMap(rawProducts);

  const now = new Date();
  const products: ProductCardProps[] = [];
  rawProducts.forEach((doc) => {
    if (products.length >= SIMILAR_LIMIT) {
      return;
    }
    const card = formatSimilarProduct(doc, mediaMap, now, digikalaOfferMap);
    if (card) {
      products.push(card);
    }
  });

  return products;
}

function productCurrentLowestPrice(product: ProductDetailData): number | null {
  const prices = product.variants
    .map((variant) => Number(variant.finalPrice))
    .filter((value) => Number.isFinite(value) && value > 0);
  if (!prices.length) {
    return null;
  }
  return Math.min(...prices);
}

function cheaperAlternatives(
  items: ProductCardProps[],
  currentLowestPrice: number | null,
): ProductCardProps[] {
  if (currentLowestPrice === null) {
    return [];
  }
  return items
    .filter(
      (item) =>
        item.inStock && typeof item.finalPrice === 'number' && item.finalPrice < currentLowestPrice,
    )
    .sort((a, b) => a.finalPrice - b.finalPrice)
    .slice(0, CHEAPER_LIMIT);
}

// Products bought together with this one (per invoice history) move to the
// front of the similar list; the category/type ordering fills in after them.
async function boostCoPurchased(
  productId: string,
  items: ProductCardProps[],
): Promise<ProductCardProps[]> {
  if (items.length < 2) return items;
  try {
    const coPurchased = await coPurchasedProductIds([productId], items.length);
    if (coPurchased.length === 0) return items;
    const rank = new Map(coPurchased.map((id, index) => [id, index]));
    return [...items].sort(
      (a, b) =>
        (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  } catch {
    return items;
  }
}

/**
 * Trims the similar list to whole rows so the grid never ends with one orphan
 * card sitting alone on a second line. Four per row at `md`, so 8 → 8, 7 → 4.
 */
function toWholeRows(items: ProductCardProps[]): ProductCardProps[] {
  if (items.length >= ROW_SIZE * 2) return items.slice(0, ROW_SIZE * 2);
  if (items.length >= ROW_SIZE) return items.slice(0, ROW_SIZE);
  return items;
}

export default async function SimilarProducts({
  product,
}: {
  product: ProductDetailData;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const ranked = await boostCoPurchased(product.id, await loadSimilarProducts(product));
  const cheaperProducts = cheaperAlternatives(ranked, productCurrentLowestPrice(product));

  // The cheaper list is a filtered slice of the same ranked set, so without this
  // every budget pick was rendered twice — once in each section, a few hundred
  // pixels apart. Promoting them out of the similar grid keeps each product to
  // one card and stops the two sections from looking like duplicates.
  const promoted = new Set(cheaperProducts.map((item) => item.id));
  const similarProducts = toWholeRows(ranked.filter((item) => !promoted.has(item.id)));

  if (similarProducts.length === 0 && cheaperProducts.length === 0) {
    return null;
  }

  // The shopper already has a clear purchase action above. One compact rail is
  // enough below the fold; rendering two full grids made the page look endless
  // and duplicated the same catalog candidates.
  const featuredProducts = toWholeRows([...cheaperProducts, ...similarProducts]).slice(
    0,
    MAX_FEATURED_RECOMMENDATIONS,
  );
  const showCheaperTitle = cheaperProducts.length > 0;

  return (
    <Stack gap={PDP_SECTION_GAP} sx={{ mt: { xs: 3, md: 4 } }}>
      <ProductSuggestionGrid
        id="featured-products"
        title={
          showCheaperTitle ? RECOMMENDATION_COPY.cheaperTitle : RECOMMENDATION_COPY.similarTitle
        }
        subtitle="چند گزینه نزدیک برای مقایسه سریع؛ برای دیدن همه کالاها به فروشگاه بروید."
        accent={showCheaperTitle ? 'success' : 'secondary'}
        items={featuredProducts}
        keyPrefix="featured"
      />
    </Stack>
  );
}
