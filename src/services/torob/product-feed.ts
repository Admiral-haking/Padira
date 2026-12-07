import { Types } from 'mongoose';

import ProductModel, { type ProductDocument } from '@/business/model-access/catalog/Product';
import CategoryModel from '@/business/model-access/catalog/Category';
import MediaModel from '@/business/model-access/media/Media';
import { connectMongoose } from '@/lib/mongoose';
import { resolveSiteBaseUrl, toAbsoluteUrl } from '@/seo/utils/url';
import { effectiveUnitPrice } from '@/services/catalog/productService';
import { resolveSitePrice } from '@/services/catalog/sitePricing';

import {
  TOROB_API_V3_VERSION,
  TOROB_FALLBACK_IMAGE_PATH,
  TOROB_MAX_GUARANTEE_LENGTH,
  TOROB_MAX_IMAGE_LINK_LENGTH,
  TOROB_MAX_LEGACY_PAGE_SIZE,
  TOROB_MAX_TEXT_LENGTH,
  TOROB_MEDIA_PATH_PREFIX,
  TOROB_PAGE_SIZE,
  TOROB_PRODUCT_CRAWL_PARAM,
  TOROB_PRODUCT_CRAWL_PARAM_VALUE,
} from './constants';
import {
  encodeTorobProductIdCursor,
  type TorobProductIdCursor,
  TOROB_CURSOR_PAGE_SIZE,
} from './product-feed-contract';

type LeanVariant = ProductDocument['variants'][number];
type ProductRecord = Record<string, unknown> & {
  _id?: unknown;
  slug?: string;
  title?: string;
  brand?: string;
  description?: string;
  categories?: unknown[];
  variants?: LeanVariant[];
  attributeValues?: Array<{ key?: string; value?: unknown }>;
  attrs?: Map<string, unknown> | Record<string, unknown>;
  createdAt?: unknown;
  updatedAt?: unknown;
};

type LookupMaps = {
  categoryMap: Map<string, string>;
  mediaMap: Map<string, string>;
};

type TorobProductCore = {
  productId: string;
  slug: string;
  pageUrl: string;
  title: string;
  subtitle?: string;
  currentPrice: number;
  oldPrice?: number;
  availability: boolean;
  stock: number;
  categories: string[];
  imageLinks: string[];
  spec: Record<string, string | number>;
  registry?: string;
  guarantee?: string;
  shortDesc?: string;
  dateAdded: string;
  dateUpdated?: string;
};

export type TorobV3Product = {
  page_unique: string;
  page_url: string;
  product_group_id?: string;
  title: string;
  subtitle?: string;
  current_price: number;
  old_price?: number;
  availability: boolean;
  category_name?: string;
  image_links: string[];
  spec: Record<string, string | number>;
  guarantee?: string;
  short_desc?: string;
  date_added: string;
  date_updated?: string;
};

export type TorobV3Result = {
  api_version: string;
  current_page: number;
  total: number;
  max_pages: number;
  next_cursor: string | null;
  products: TorobV3Product[];
};

export type TorobLegacyProduct = {
  product_id: string;
  id: string;
  page_unique: string;
  title: string;
  page_url: string;
  price: number;
  current_price: number;
  availability: 'instock' | 'outofstock';
  stock: number;
  stock_quantity: number;
  old_price?: number;
  categories: string[];
  category_name?: string;
  image_link: string;
  image_links: string[];
  subtitle?: string;
  short_desc?: string;
  spec?: Record<string, string | number>;
  registry?: string;
  guarantee?: string;
};

export type TorobLegacyResult = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  products: TorobLegacyProduct[];
};

const PRODUCT_FEED_PROJECTION = {
  slug: 1,
  title: 1,
  brand: 1,
  description: 1,
  categories: 1,
  variants: 1,
  attributeValues: 1,
  attrs: 1,
  createdAt: 1,
  updatedAt: 1,
};

function resolveTorobBaseUrl(baseUrl?: URL): URL {
  return baseUrl ?? resolveSiteBaseUrl() ?? new URL('http://62.3.41.87');
}

export function toTorobStringId(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof (value as { toString: () => string }).toString === 'function') {
    return (value as { toString: () => string }).toString();
  }
  return '';
}

export function parseTorobPositiveInt(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

export function normalizeTorobLegacyPageSize(value: string | null): number {
  const parsed = parseTorobPositiveInt(value, TOROB_PAGE_SIZE);
  if (parsed < TOROB_PAGE_SIZE) return TOROB_PAGE_SIZE;
  if (parsed > TOROB_MAX_LEGACY_PAGE_SIZE) return TOROB_MAX_LEGACY_PAGE_SIZE;
  return parsed;
}

export function isTorobMongoObjectId(value: string): boolean {
  try {
    return Types.ObjectId.isValid(value) && new Types.ObjectId(value).toString() === value;
  } catch {
    return false;
  }
}

export function truncateTorobText(
  value: unknown,
  maxLength = TOROB_MAX_TEXT_LENGTH,
): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

export function getTorobProductPageUrl(slug: string, baseUrl?: URL): string {
  if (!slug) return '';
  const url = toAbsoluteUrl(`/product/${encodeURIComponent(slug)}`, resolveTorobBaseUrl(baseUrl));
  try {
    const parsed = new URL(url);
    parsed.searchParams.set(TOROB_PRODUCT_CRAWL_PARAM, TOROB_PRODUCT_CRAWL_PARAM_VALUE);
    return parsed.toString();
  } catch {
    return `${url}${url.includes('?') ? '&' : '?'}${TOROB_PRODUCT_CRAWL_PARAM}=${TOROB_PRODUCT_CRAWL_PARAM_VALUE}`;
  }
}

export function slugFromTorobProductUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const match = url.pathname.match(/^\/(?:product|store)\/(.+?)\/?$/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    const path = value.split('?')[0] ?? '';
    const match = path.match(/^\/(?:product|store)\/(.+?)\/?$/);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

export function getTorobPageUnique(product: ProductRecord): string {
  return toTorobStringId(product._id);
}

function getActiveVariants(product: ProductRecord): LeanVariant[] {
  return (Array.isArray(product.variants) ? product.variants : []).filter(
    (variant) => variant?.active !== false,
  );
}

function dateToIso(value: unknown, fallback: Date): string {
  const date = value instanceof Date ? value : value ? new Date(String(value)) : fallback;
  return Number.isNaN(date.getTime()) ? fallback.toISOString() : date.toISOString();
}

function attributeToString(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (Array.isArray(value)) return value.map((item) => String(item)).join('، ');
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.name === 'string') return record.name;
    if (typeof record.label === 'string') return record.label;
    if (typeof record.key === 'string') return record.key;
  }
  return String(value);
}

function readAttributeValue(product: ProductRecord, key: string): string | undefined {
  const attrs = product.attrs;
  if (attrs && typeof attrs === 'object') {
    const value = attrs instanceof Map ? attrs.get(key) : attrs[key];
    const formatted = attributeToString(value);
    if (formatted) return formatted;
  }

  const attributes = Array.isArray(product.attributeValues) ? product.attributeValues : [];
  const match = attributes.find((item) => item?.key === key);
  return attributeToString(match?.value);
}

function getSpec(product: ProductRecord): Record<string, string | number> {
  const spec: Record<string, string | number> = {};
  const brand = truncateTorobText(product.brand);
  if (brand) spec.brand = brand;

  const attributes = Array.isArray(product.attributeValues) ? product.attributeValues : [];
  for (const attr of attributes) {
    if (!attr?.key) continue;
    const formatted = attributeToString(attr.value);
    if (formatted !== undefined) spec[attr.key] = formatted;
  }

  // Torob v3 requires `spec` even when the product has no specification rows.
  return spec;
}

function collectLookupIds(products: ProductRecord[]) {
  const categoryIds = new Set<string>();
  const mediaIds = new Set<string>();

  for (const product of products) {
    for (const categoryId of Array.isArray(product.categories) ? product.categories : []) {
      const id = toTorobStringId(categoryId);
      if (id && Types.ObjectId.isValid(id)) categoryIds.add(id);
    }

    for (const variant of getActiveVariants(product)) {
      for (const mediaId of Array.isArray(variant.mediaIds) ? variant.mediaIds : []) {
        const id = toTorobStringId(mediaId);
        if (id && Types.ObjectId.isValid(id)) mediaIds.add(id);
      }
    }
  }

  return { categoryIds, mediaIds };
}

async function loadLookupMaps(products: ProductRecord[]): Promise<LookupMaps> {
  const { categoryIds, mediaIds } = collectLookupIds(products);
  const [categoryDocs, mediaDocs] = await Promise.all([
    categoryIds.size
      ? CategoryModel.find(
          { _id: { $in: Array.from(categoryIds).map((id) => new Types.ObjectId(id)) } },
          { name: 1, slug: 1 },
        )
          .lean()
          .exec()
      : [],
    mediaIds.size
      ? MediaModel.find(
          { _id: { $in: Array.from(mediaIds).map((id) => new Types.ObjectId(id)) } },
          { originalId: 1, mobileId: 1, thumbId: 1 },
        )
          .lean()
          .exec()
      : [],
  ]);

  return {
    categoryMap: new Map(
      categoryDocs.map((doc) => [toTorobStringId(doc._id), String(doc.name || doc.slug || '')]),
    ),
    mediaMap: new Map(
      mediaDocs.map((doc) => [
        toTorobStringId(doc._id),
        toTorobStringId(doc.originalId) ||
          toTorobStringId(doc.mobileId) ||
          toTorobStringId(doc.thumbId),
      ]),
    ),
  };
}

export function getTorobImageLinks(
  product: { variants?: Array<{ active?: boolean; mediaIds?: unknown[] }> },
  mediaMap: Map<string, string>,
  baseUrl?: URL,
) {
  const links: string[] = [];
  const seen = new Set<string>();

  // Keep products visible to Torob even when their variants are inactive or
  // media processing has not completed yet. A product without a real image
  // still needs one valid absolute image URL in the feed.
  for (const variant of Array.isArray(product.variants) ? product.variants : []) {
    for (const mediaId of Array.isArray(variant.mediaIds) ? variant.mediaIds : []) {
      const resolvedMediaId = mediaMap.get(toTorobStringId(mediaId));
      if (!resolvedMediaId) continue;
      const url = toAbsoluteUrl(`${TOROB_MEDIA_PATH_PREFIX}/${resolvedMediaId}`, baseUrl);
      if (!url || url.length > TOROB_MAX_IMAGE_LINK_LENGTH || seen.has(url)) continue;
      seen.add(url);
      links.push(url);
    }
  }

  if (!links.length) {
    const fallbackUrl = toAbsoluteUrl(TOROB_FALLBACK_IMAGE_PATH, baseUrl ?? resolveTorobBaseUrl());
    if (fallbackUrl && fallbackUrl.length <= TOROB_MAX_IMAGE_LINK_LENGTH) {
      links.push(fallbackUrl);
    }
  }

  return links;
}

function formatCoreProduct(
  product: ProductRecord,
  lookups: LookupMaps,
  baseUrl?: URL,
  now = new Date(),
): TorobProductCore | null {
  const productId = getTorobPageUnique(product);
  const slug = typeof product.slug === 'string' ? product.slug : '';
  const pageUrl = getTorobProductPageUrl(slug, baseUrl);
  if (!productId || !slug || !pageUrl) return null;

  let stock = 0;
  const priced: Array<{
    finalPrice: number;
    basePrice: number;
    discounted: boolean;
    inStock: boolean;
  }> = [];

  for (const variant of getActiveVariants(product)) {
    // Each storefront serves its own Torob feed from its own process, so the feed
    // advertises that site's price — base and final resolved the same way.
    const sitePrice = resolveSitePrice(variant);
    const basePrice = Number(sitePrice.amount ?? Number.NaN);
    if (!Number.isFinite(basePrice)) continue;

    const finalPrice = effectiveUnitPrice(variant, now);
    if (!Number.isFinite(finalPrice)) continue;

    const quantity = Number(variant?.inventory?.quantity ?? Number.NaN);
    const variantStock = Number.isFinite(quantity) ? Math.max(0, quantity) : 0;
    stock += variantStock;

    priced.push({
      finalPrice,
      basePrice,
      discounted: Boolean(sitePrice.offer) && finalPrice < basePrice,
      inStock: variantStock > 0,
    });
  }

  // Price from IN-STOCK variants when any exist: a sold-out cheap variant must
  // not set the advertised price while availability comes from other variants
  // (Torob then shows a price the buyer can't actually get).
  const pricePool = priced.some((p) => p.inStock) ? priced.filter((p) => p.inStock) : priced;
  let minPrice: number | null = null;
  let minOldPrice: number | undefined;
  for (const p of pricePool) {
    if (minPrice === null || p.finalPrice < minPrice) minPrice = p.finalPrice;
    if (p.discounted && (minOldPrice === undefined || p.basePrice < minOldPrice)) {
      minOldPrice = p.basePrice;
    }
  }

  const categories = (Array.isArray(product.categories) ? product.categories : [])
    .map((categoryId) => lookups.categoryMap.get(toTorobStringId(categoryId)))
    .filter((value): value is string => Boolean(value));
  // Torob requires a real price even when out of stock; availability alone
  // signals the stock state. Sending price=0 makes Torob reject the product
  // with "اطلاعات محصول به شکل صحیح دریافت نشده".
  const currentPrice = minPrice !== null ? Math.round(minPrice) : 0;
  const oldPrice =
    minOldPrice !== undefined && minOldPrice > currentPrice ? Math.round(minOldPrice) : undefined;
  const guarantee = truncateTorobText(
    readAttributeValue(product, 'guarantee'),
    TOROB_MAX_GUARANTEE_LENGTH,
  );

  return {
    productId,
    slug,
    pageUrl,
    title: truncateTorobText(product.title) ?? '',
    subtitle: truncateTorobText(product.brand),
    currentPrice,
    oldPrice,
    availability: stock > 0,
    stock: Math.floor(stock),
    categories,
    imageLinks: getTorobImageLinks(product, lookups.mediaMap, baseUrl),
    spec: getSpec(product),
    registry: readAttributeValue(product, 'registry'),
    guarantee,
    shortDesc: truncateTorobText(product.description),
    dateAdded: dateToIso(product.createdAt, now),
    dateUpdated: product.updatedAt ? dateToIso(product.updatedAt, now) : undefined,
  };
}

function toV3Product(core: TorobProductCore): TorobV3Product {
  const item: TorobV3Product = {
    page_unique: core.productId,
    page_url: core.pageUrl,
    product_group_id: core.productId,
    title: core.title,
    subtitle: core.subtitle,
    current_price: core.currentPrice,
    old_price: core.oldPrice,
    availability: core.availability,
    category_name: core.categories[0],
    image_links: core.imageLinks,
    spec: core.spec,
    guarantee: core.guarantee,
    short_desc: core.shortDesc,
    date_added: core.dateAdded,
    date_updated: core.dateUpdated,
  };

  Object.keys(item).forEach((key) => {
    if (item[key as keyof TorobV3Product] === undefined) {
      delete item[key as keyof TorobV3Product];
    }
  });
  return item;
}

function toLegacyProduct(core: TorobProductCore): TorobLegacyProduct {
  const item: TorobLegacyProduct = {
    product_id: core.productId,
    id: core.productId,
    page_unique: core.productId,
    title: core.title,
    page_url: core.pageUrl,
    price: core.currentPrice,
    current_price: core.currentPrice,
    availability: core.availability ? 'instock' : 'outofstock',
    stock: core.stock,
    stock_quantity: core.stock,
    old_price: core.oldPrice,
    categories: core.categories,
    category_name: core.categories[0],
    image_link: core.imageLinks[0] ?? '',
    image_links: core.imageLinks,
    subtitle: core.subtitle,
    short_desc: core.shortDesc,
    spec: core.spec,
    registry: core.registry,
    guarantee: core.guarantee,
  };

  Object.keys(item).forEach((key) => {
    if (item[key as keyof TorobLegacyProduct] === undefined) {
      delete item[key as keyof TorobLegacyProduct];
    }
  });
  return item;
}

async function formatProducts<T>(
  products: ProductRecord[],
  mapper: (core: TorobProductCore) => T,
  baseUrl = resolveTorobBaseUrl(),
  now = new Date(),
): Promise<T[]> {
  const lookups = await loadLookupMaps(products);
  return products
    .map((product) => formatCoreProduct(product, lookups, baseUrl, now))
    .filter((product): product is TorobProductCore => Boolean(product))
    .map(mapper);
}

function emptyV3Result(currentPage = 1): TorobV3Result {
  return {
    api_version: TOROB_API_V3_VERSION,
    current_page: currentPage,
    total: 0,
    max_pages: 1,
    next_cursor: null,
    products: [],
  };
}

export async function getTorobV3ProductsByPage(page: number, sort: string): Promise<TorobV3Result> {
  await connectMongoose();
  const skip = (page - 1) * TOROB_PAGE_SIZE;
  const sortQuery: Record<string, 1 | -1> =
    sort === 'date_updated_desc' ? { updatedAt: -1, _id: -1 } : { createdAt: -1, _id: -1 };
  const query = { status: 'active' as const };

  const [products, total] = await Promise.all([
    ProductModel.find(query)
      .select(PRODUCT_FEED_PROJECTION)
      .sort(sortQuery)
      .skip(skip)
      .limit(TOROB_PAGE_SIZE)
      .lean()
      .exec(),
    ProductModel.countDocuments(query),
  ]);

  return {
    api_version: TOROB_API_V3_VERSION,
    current_page: page,
    total,
    max_pages: Math.max(1, Math.ceil(total / TOROB_PAGE_SIZE)),
    next_cursor: null,
    products: await formatProducts(products as ProductRecord[], toV3Product),
  };
}

export async function getTorobV3ProductsByProductIdCursor(
  cursor?: TorobProductIdCursor,
): Promise<TorobV3Result> {
  await connectMongoose();

  const query = cursor
    ? { status: 'active' as const, _id: { $lt: new Types.ObjectId(cursor.id) } }
    : { status: 'active' as const };
  const currentPage = cursor?.page ?? 1;

  const [products, total] = await Promise.all([
    ProductModel.find(query)
      .select(PRODUCT_FEED_PROJECTION)
      .sort({ _id: -1 })
      .limit(TOROB_CURSOR_PAGE_SIZE + 1)
      .lean()
      .exec(),
    ProductModel.countDocuments({ status: 'active' }),
  ]);

  const hasMore = products.length > TOROB_CURSOR_PAGE_SIZE;
  const pageProducts = products.slice(0, TOROB_CURSOR_PAGE_SIZE) as ProductRecord[];
  const lastProduct = pageProducts.at(-1);
  const nextCursor =
    hasMore && lastProduct
      ? encodeTorobProductIdCursor(toTorobStringId(lastProduct._id), currentPage + 1)
      : null;

  return {
    api_version: TOROB_API_V3_VERSION,
    current_page: currentPage,
    total,
    max_pages: Math.max(1, Math.ceil(total / TOROB_CURSOR_PAGE_SIZE)),
    next_cursor: nextCursor,
    products: await formatProducts(pageProducts, toV3Product),
  };
}

export async function getTorobV3ProductsByUrls(pageUrls: string[]): Promise<TorobV3Result> {
  await connectMongoose();
  const slugs = pageUrls.map((url) => slugFromTorobProductUrl(url)).filter(Boolean) as string[];
  if (!slugs.length) return emptyV3Result();

  const products = await ProductModel.find({ slug: { $in: slugs }, status: 'active' })
    .select(PRODUCT_FEED_PROJECTION)
    .lean()
    .exec();
  const resultProducts = await formatProducts(products as ProductRecord[], toV3Product);

  return {
    api_version: TOROB_API_V3_VERSION,
    current_page: 1,
    total: resultProducts.length,
    max_pages: 1,
    next_cursor: null,
    products: resultProducts,
  };
}

export async function getTorobV3ProductsByUniques(pageUniques: string[]): Promise<TorobV3Result> {
  await connectMongoose();
  const ids = pageUniques
    .map((unique) => unique.split('_')[0]?.trim() ?? '')
    .filter((id) => id && Types.ObjectId.isValid(id));
  if (!ids.length) return emptyV3Result();

  const products = await ProductModel.find({
    _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
    status: 'active',
  })
    .select(PRODUCT_FEED_PROJECTION)
    .lean()
    .exec();
  const resultProducts = await formatProducts(products as ProductRecord[], toV3Product);

  return {
    api_version: TOROB_API_V3_VERSION,
    current_page: 1,
    total: resultProducts.length,
    max_pages: 1,
    next_cursor: null,
    products: resultProducts,
  };
}

export async function getTorobLegacyProducts(options: {
  page: number;
  pageSize: number;
  productIdOrSlug?: string | null;
  pageUrl?: string | null;
}): Promise<TorobLegacyResult> {
  await connectMongoose();
  const query: Record<string, unknown> = { status: 'active' };
  const productKey = options.productIdOrSlug?.trim();
  const pageUrlSlug = slugFromTorobProductUrl(options.pageUrl ?? null);

  if (productKey) {
    query[isTorobMongoObjectId(productKey) ? '_id' : 'slug'] = isTorobMongoObjectId(productKey)
      ? new Types.ObjectId(productKey)
      : productKey;
  } else if (pageUrlSlug) {
    query.slug = pageUrlSlug;
  }

  const skip = (options.page - 1) * options.pageSize;
  const [products, total] = await Promise.all([
    ProductModel.find(query)
      .select(PRODUCT_FEED_PROJECTION)
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(options.pageSize)
      .lean()
      .exec(),
    ProductModel.countDocuments(query),
  ]);

  return {
    page: options.page,
    pageSize: options.pageSize,
    total,
    totalPages: total > 0 ? Math.ceil(total / options.pageSize) : 0,
    products: await formatProducts(products as ProductRecord[], toLegacyProduct),
  };
}
