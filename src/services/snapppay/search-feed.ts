import { Types } from 'mongoose';

import ProductModel, { type ProductDocument } from '@/business/model-access/catalog/Product';
import CategoryModel from '@/business/model-access/catalog/Category';
import MediaModel from '@/business/model-access/media/Media';
import { connectMongoose } from '@/lib/mongoose';
import { buildMediaUrl, resolveSiteBaseUrl, toAbsoluteUrl } from '@/seo/utils/url';
import { effectiveUnitPrice } from '@/services/catalog/productService';
import { resolveSitePrice } from '@/services/catalog/sitePricing';
import { scopedToSite } from '@/services/settings/siteScope';

import {
  SNAPPPAY_MAX_DESCRIPTION_VALUE_LENGTH,
  SNAPPPAY_MAX_IMAGES,
  SNAPPPAY_MAX_PAGE_SIZE,
  SNAPPPAY_MAX_TITLE_LENGTH,
  SNAPPPAY_PAGE_SIZE,
  SNAPPPAY_RIAL_PER_TOMAN,
} from './constants';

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
};

/** One row of the feed, in exactly the field names SnappPay documents. */
export type SnappPayProduct = {
  id: string;
  title: string;
  subtitle?: string;
  link: string;
  image_link: string[];
  availability: 'in stock' | 'out of stock';
  regular_price: number;
  sale_price: number;
  category?: string;
  brand?: string;
  description?: Record<string, string>;
  GTIN?: string;
  color?: string;
  size?: string;
};

export type SnappPayFeedResult = {
  page: number;
  size: number;
  total: number;
  total_pages: number;
  count: number;
  products: SnappPayProduct[];
};

type CategoryNode = { name: string; ancestors: string[] };
type LookupMaps = {
  categories: Map<string, CategoryNode>;
  media: Map<string, string>;
};

const FEED_PROJECTION = {
  slug: 1,
  title: 1,
  brand: 1,
  description: 1,
  categories: 1,
  variants: 1,
  attributeValues: 1,
  attrs: 1,
  updatedAt: 1,
};

/** Attribute keys that are storage details, not something a shopper reads. */
const HIDDEN_ATTRIBUTE_KEYS = new Set([
  'weightGrams',
  'weight_grams',
  'image',
  'images',
  'gallery',
  'registry',
]);

function toStringId(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof (value as { toString: () => string }).toString === 'function') {
    return (value as { toString: () => string }).toString();
  }
  return '';
}

export function parsePositiveInt(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

export function normalizePageSize(value: string | null): number {
  const parsed = parsePositiveInt(value, SNAPPPAY_PAGE_SIZE);
  return Math.min(parsed, SNAPPPAY_MAX_PAGE_SIZE);
}

/** Toman → Rial, rounded to a whole Rial. */
export function toRial(toman: number): number {
  return Math.round(toman * SNAPPPAY_RIAL_PER_TOMAN);
}

/**
 * A GTIN is 8, 12, 13 or 14 digits. The catalogue's `barcode` field also holds
 * internal codes like `001-000401`, which are not GTINs — emitting those would
 * make SnappPay match our products against unrelated ones.
 */
export function toGtin(barcode: unknown): string | undefined {
  if (typeof barcode !== 'string') return undefined;
  const digits = barcode.trim();
  return /^\d{8}$|^\d{12,14}$/.test(digits) ? digits : undefined;
}

function truncate(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

function attributeToString(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (Array.isArray(value)) return value.map((item) => String(item)).join('، ');
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const picked = record.name ?? record.label ?? record.title ?? record.value ?? record.key;
    return picked === undefined ? undefined : String(picked);
  }
  const text = String(value).trim();
  return text || undefined;
}

function activeVariants(product: ProductRecord): LeanVariant[] {
  return (Array.isArray(product.variants) ? product.variants : []).filter(
    (variant) => variant?.active !== false,
  );
}

/** Distinct non-empty values, so single-valued traits can be promoted to the row. */
function distinctValues(values: (string | undefined)[]): string[] {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))));
}

async function loadLookups(products: ProductRecord[]): Promise<LookupMaps> {
  const categoryIds = new Set<string>();
  const mediaIds = new Set<string>();

  for (const product of products) {
    for (const id of Array.isArray(product.categories) ? product.categories : []) {
      const value = toStringId(id);
      if (value && Types.ObjectId.isValid(value)) categoryIds.add(value);
    }
    for (const variant of activeVariants(product)) {
      for (const id of Array.isArray(variant.mediaIds) ? variant.mediaIds : []) {
        const value = toStringId(id);
        if (value && Types.ObjectId.isValid(value)) mediaIds.add(value);
      }
    }
  }

  const [categoryDocs, mediaDocs] = await Promise.all([
    categoryIds.size
      ? CategoryModel.find(
          { _id: { $in: Array.from(categoryIds).map((id) => new Types.ObjectId(id)) } },
          { name: 1, slug: 1, ancestors: 1 },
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

  // Ancestor names are needed to spell out the full path, and an ancestor is
  // usually not itself attached to the product — so fetch that second layer.
  const ancestorIds = new Set<string>();
  for (const doc of categoryDocs) {
    for (const id of (doc as { ancestors?: unknown[] }).ancestors ?? []) {
      const value = toStringId(id);
      if (value && Types.ObjectId.isValid(value) && !categoryIds.has(value)) ancestorIds.add(value);
    }
  }
  const ancestorDocs = ancestorIds.size
    ? await CategoryModel.find(
        { _id: { $in: Array.from(ancestorIds).map((id) => new Types.ObjectId(id)) } },
        { name: 1, slug: 1, ancestors: 1 },
      )
        .lean()
        .exec()
    : [];

  const categories = new Map<string, CategoryNode>();
  for (const doc of [...categoryDocs, ...ancestorDocs]) {
    const record = doc as { _id?: unknown; name?: string; slug?: string; ancestors?: unknown[] };
    categories.set(toStringId(record._id), {
      name: String(record.name || record.slug || ''),
      ancestors: (record.ancestors ?? []).map(toStringId).filter(Boolean),
    });
  }

  return {
    categories,
    media: new Map(
      mediaDocs.map((doc) => {
        const record = doc as {
          _id?: unknown;
          originalId?: unknown;
          mobileId?: unknown;
          thumbId?: unknown;
        };
        return [
          toStringId(record._id),
          toStringId(record.originalId) ||
            toStringId(record.mobileId) ||
            toStringId(record.thumbId),
        ];
      }),
    ),
  };
}

/**
 * SnappPay wants the category "as precise as possible, ending at the product
 * type", so the deepest attached category wins and its ancestors are spelled
 * out ahead of it.
 */
function buildCategoryPath(product: ProductRecord, categories: Map<string, CategoryNode>) {
  const attached = (Array.isArray(product.categories) ? product.categories : [])
    .map((id) => ({ id: toStringId(id), node: categories.get(toStringId(id)) }))
    .filter((entry): entry is { id: string; node: CategoryNode } => Boolean(entry.node));
  if (!attached.length) return undefined;

  const deepest = attached.reduce((best, entry) =>
    entry.node.ancestors.length > best.node.ancestors.length ? entry : best,
  );

  const names = [
    ...deepest.node.ancestors.map((id) => categories.get(id)?.name).filter(Boolean),
    deepest.node.name,
  ].filter(Boolean);

  return names.length ? names.join(' > ') : undefined;
}

function buildImageLinks(
  product: ProductRecord,
  media: Map<string, string>,
  baseUrl?: URL,
): string[] {
  const links: string[] = [];
  const seen = new Set<string>();

  for (const variant of activeVariants(product)) {
    for (const mediaId of Array.isArray(variant.mediaIds) ? variant.mediaIds : []) {
      const resolved = media.get(toStringId(mediaId));
      if (!resolved) continue;
      const url = buildMediaUrl(resolved, baseUrl);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      links.push(url);
      if (links.length >= SNAPPPAY_MAX_IMAGES) return links;
    }
  }

  return links;
}

/**
 * The attribute/value object SnappPay asks for. Product-level attributes plus
 * the brand; the free-text description is kept as a `توضیحات` entry so nothing
 * the merchant wrote is silently dropped.
 */
function buildDescription(product: ProductRecord): Record<string, string> | undefined {
  const description: Record<string, string> = {};

  const brand = truncate(product.brand, SNAPPPAY_MAX_DESCRIPTION_VALUE_LENGTH);
  if (brand) description['برند'] = brand;

  const attrs = product.attrs;
  const fromMap =
    attrs instanceof Map
      ? Array.from(attrs.entries())
      : attrs && typeof attrs === 'object'
        ? Object.entries(attrs as Record<string, unknown>)
        : [];
  const fromList = (Array.isArray(product.attributeValues) ? product.attributeValues : []).map(
    (entry) => [entry?.key ?? '', entry?.value] as const,
  );

  for (const [key, value] of [...fromMap, ...fromList]) {
    if (!key || HIDDEN_ATTRIBUTE_KEYS.has(key)) continue;
    const text = truncate(attributeToString(value), SNAPPPAY_MAX_DESCRIPTION_VALUE_LENGTH);
    if (text) description[key] = text;
  }

  const freeText = truncate(product.description, SNAPPPAY_MAX_DESCRIPTION_VALUE_LENGTH);
  if (freeText && !description['توضیحات']) description['توضیحات'] = freeText;

  return Object.keys(description).length ? description : undefined;
}

/**
 * Prices come from the variants a shopper can actually buy: when anything is in
 * stock, sold-out variants are excluded so the advertised price is never one
 * that cannot be honoured. Mirrors the same rule the Torob feed follows.
 */
function resolvePricing(product: ProductRecord, now: Date) {
  const priced: Array<{ regular: number; sale: number; inStock: boolean }> = [];
  let stock = 0;

  for (const variant of activeVariants(product)) {
    const regular = Number(resolveSitePrice(variant).amount ?? Number.NaN);
    const sale = Number(effectiveUnitPrice(variant, now));
    if (!Number.isFinite(regular) || !Number.isFinite(sale)) continue;

    const quantity = Number(variant?.inventory?.quantity ?? Number.NaN);
    const variantStock = Number.isFinite(quantity) ? Math.max(0, quantity) : 0;
    stock += variantStock;
    priced.push({ regular, sale, inStock: variantStock > 0 });
  }

  const pool = priced.some((entry) => entry.inStock)
    ? priced.filter((entry) => entry.inStock)
    : priced;
  if (!pool.length) return { regular: 0, sale: 0, stock };

  const cheapest = pool.reduce((best, entry) => (entry.sale < best.sale ? entry : best));
  return {
    regular: Math.max(cheapest.regular, cheapest.sale),
    sale: cheapest.sale,
    stock,
  };
}

function formatProduct(
  product: ProductRecord,
  lookups: LookupMaps,
  baseUrl?: URL,
  now = new Date(),
): SnappPayProduct | null {
  const id = toStringId(product._id);
  const slug = typeof product.slug === 'string' ? product.slug : '';
  const title = truncate(product.title, SNAPPPAY_MAX_TITLE_LENGTH);
  if (!id || !slug || !title) return null;

  const variants = activeVariants(product);
  const { regular, sale, stock } = resolvePricing(product, now);

  const colors = distinctValues(variants.map((variant) => variant.colorName ?? undefined));
  const sizes = distinctValues(
    variants.map((variant) =>
      attributeToString(
        (variant.attributeValues ?? []).find((attr) => attr?.key === 'size')?.value,
      ),
    ),
  );
  const gtins = distinctValues(variants.map((variant) => toGtin(variant.barcode)));

  const item: SnappPayProduct = {
    id,
    title,
    subtitle: truncate(product.brand, SNAPPPAY_MAX_TITLE_LENGTH),
    link: toAbsoluteUrl(`/product/${encodeURIComponent(slug)}`, baseUrl),
    image_link: buildImageLinks(product, lookups.media, baseUrl),
    availability: stock > 0 ? 'in stock' : 'out of stock',
    regular_price: toRial(regular),
    sale_price: toRial(sale),
    category: buildCategoryPath(product, lookups.categories),
    brand: truncate(product.brand, SNAPPPAY_MAX_TITLE_LENGTH),
    description: buildDescription(product),
    // Only meaningful when the whole product carries one value; otherwise the
    // trait belongs to individual variants and stating one would be wrong.
    GTIN: gtins.length === 1 ? gtins[0] : undefined,
    color: colors.length === 1 ? colors[0] : undefined,
    size: sizes.length === 1 ? sizes[0] : undefined,
  };

  (Object.keys(item) as (keyof SnappPayProduct)[]).forEach((key) => {
    if (item[key] === undefined) delete item[key];
  });
  return item;
}

function feedFilter() {
  return scopedToSite({ status: 'active', 'variants.0': { $exists: true } });
}

async function formatMany(products: ProductRecord[]): Promise<SnappPayProduct[]> {
  const baseUrl = resolveSiteBaseUrl();
  const lookups = await loadLookups(products);
  const now = new Date();
  return products
    .map((product) => formatProduct(product, lookups, baseUrl, now))
    .filter((item): item is SnappPayProduct => item !== null);
}

/** Paginated feed. `page` is 1-based, matching SnappPay's `page`/`size` params. */
export async function getSnappPayFeed(page: number, size: number): Promise<SnappPayFeedResult> {
  await connectMongoose();

  const safePage = Math.max(1, Math.floor(page) || 1);
  const safeSize = Math.min(
    Math.max(1, Math.floor(size) || SNAPPPAY_PAGE_SIZE),
    SNAPPPAY_MAX_PAGE_SIZE,
  );
  const filter = feedFilter();

  const [total, docs] = await Promise.all([
    ProductModel.countDocuments(filter).exec(),
    ProductModel.find(filter, FEED_PROJECTION)
      // `_id` breaks ties so a product cannot repeat or vanish across pages
      // while the crawler is walking the catalogue.
      .sort({ updatedAt: -1, _id: -1 })
      .skip((safePage - 1) * safeSize)
      .limit(safeSize)
      .lean()
      .exec(),
  ]);

  const products = await formatMany(docs as ProductRecord[]);

  return {
    page: safePage,
    size: safeSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / safeSize)),
    count: products.length,
    products,
  };
}

/**
 * Single product by id or slug, so SnappPay can refresh a hot product without
 * re-walking the whole feed (their docs ask for exactly this).
 */
export async function getSnappPayProduct(key: string): Promise<SnappPayProduct | null> {
  await connectMongoose();

  const trimmed = key.trim();
  if (!trimmed) return null;

  const identifiers: Record<string, unknown>[] = [{ slug: trimmed }];
  if (Types.ObjectId.isValid(trimmed)) identifiers.push({ _id: new Types.ObjectId(trimmed) });
  identifiers.push({ 'variants.sku': trimmed });

  const doc = await ProductModel.findOne(
    { $and: [feedFilter(), { $or: identifiers }] },
    FEED_PROJECTION,
  )
    .lean()
    .exec();
  if (!doc) return null;

  const [product] = await formatMany([doc as ProductRecord]);
  return product ?? null;
}
