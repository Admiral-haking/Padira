import { unstable_cache, revalidateTag, revalidatePath } from 'next/cache';
import type { Document } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel, { type ProductDocument } from '@/models/catalog/Product';
import BrandModel from '@/models/catalog/Brand';
import CategoryModel, { type CategoryDocument } from '@/models/catalog/Category';
import ProductTypeModel, { type ProductTypeDocument } from '@/models/catalog/ProductType';
import { BlogCategoryModel, type BlogCategoryDocument } from '@/models/content/BlogCategory';
import { BlogPostModel, type BlogPostDocument } from '@/models/content/BlogPost';
import { PageModel, type PageDocument } from '@/models/content/Page';
import { SlideModel, type SlideDocument, type SlidePlacement } from '@/models/content/Slide';
import {
  DEFAULT_SLIDE_DEVICE,
  DEFAULT_SLIDE_PLACEMENT,
  isSlideDevice,
  type SlideDevice,
} from '@/content/slide-placements';
import { MetaOverrideModel, type MetaOverrideDocument } from '@/models/seo/MetaOverride';
import { SiteInfoModel, type SiteInfoDocument } from '@/models/settings/SiteInfo';
import { SiteConfigModel, type SiteConfigDocument } from '@/models/settings/SiteConfig';
import { getSiteSettingsKey } from '@/services/settings/settingsKey';
import {
  currentSiteKey,
  siteRecordVisibilityFilter,
  siteVisibilityFilter,
  scopedSiteRecord,
  scopedToSite,
} from '@/services/settings/siteScope';
import { OfferModel, type OfferDocument } from '@/models/orders/Offer';
import { TransportModel, type TransportDocument } from '@/models/orders/Transport';
import {
  getDiscountProducts,
  getNewestProducts,
  getPopularProducts,
} from '@/services/catalog/productUtilService';

export const TAGS = {
  SITE_INFO: 'site-info',
  SITE_CONFIG: 'site-config',
  CATEGORY_TREE: 'category-tree',
  PRODUCT_TYPE: (id: string) => `product-type:${id}`,
  PRODUCT: (slug: string) => `product:${slug}`,
  PRODUCT_LIST: 'product:list',
  CATALOG: 'catalog',
  BLOG_CATEGORY_TREE: 'blog:categories',
  BLOG_LIST: 'blog:list',
  BLOG_POST: (slug: string) => `blog:post:${slug}`,
  PAGE: (slug: string) => `page:${slug}`,
  PAGE_LIST: 'page:list',
  SLIDES: 'slides',
  BRANDS: 'brands',
  META: (slug: string) => `meta:${slug}`,
  OFFERS: 'offers',
  OFFER: (code: string) => `offer:${code}`,
  TRANSPORT: 'transport',
  MEDIA_GROUP: (groupId: string) => `media:${groupId}`,
  SETTINGS: 'settings',
} as const;

type Lean<T> = T extends Document<infer U> ? U : T extends { toJSON(): infer R } ? R : T;

type AnyArray = readonly string[];

type AsyncFn<Args extends unknown[], Result> = (...args: Args) => Promise<Result>;

type TagFactory<Args extends unknown[]> = (...args: Args) => AnyArray;

function createCachedFunction<Args extends unknown[], Result>(
  fn: AsyncFn<Args, Result>,
  keyFactory: TagFactory<Args>,
  tagFactory?: TagFactory<Args>,
): AsyncFn<Args, Result> {
  return async (...args: Args) => {
    // Establish the connection outside the cache boundary. unstable_cache skips
    // running `fn` on a cache hit, so any connectMongoose() inside `fn` would be
    // bypassed — leaving callers that query Mongoose models directly after a
    // cached load (e.g. the home media loaders) hitting an unconnected client
    // and timing out with "buffering timed out".
    await connectMongoose();
    const keyParts = [...keyFactory(...args)];
    const tags = tagFactory ? [...tagFactory(...args)] : undefined;
    const cached = unstable_cache(() => fn(...args), keyParts, tags ? { tags } : undefined);
    return cached();
  };
}

const loadSiteInfoCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return (await SiteInfoModel.findOne({ siteKey }).lean()) ?? null;
  },
  (siteKey: string) => ['site-info', siteKey],
  (siteKey: string) => [`${TAGS.SITE_INFO}:${siteKey}`, TAGS.SETTINGS],
);

export async function loadSiteInfo(): Promise<Lean<SiteInfoDocument> | null> {
  return loadSiteInfoCached(getSiteSettingsKey());
}

const loadSiteConfigCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return (await SiteConfigModel.findOne({ siteKey }).lean()) ?? null;
  },
  (siteKey: string) => ['site-config', siteKey],
  (siteKey: string) => [`${TAGS.SITE_CONFIG}:${siteKey}`, TAGS.SETTINGS],
);

export async function loadSiteConfig(): Promise<Lean<SiteConfigDocument> | null> {
  return loadSiteConfigCached(getSiteSettingsKey());
}

const loadCategoryTreeCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return CategoryModel.find(siteVisibilityFilter(siteKey)).sort({ depth: 1, position: 1 }).lean();
  },
  (siteKey: string) => ['category-tree', siteKey],
  (siteKey: string) => [`${TAGS.CATEGORY_TREE}:${siteKey}`, TAGS.CATEGORY_TREE, TAGS.CATALOG],
);

export async function loadCategoryTree(): Promise<Lean<CategoryDocument>[]> {
  return loadCategoryTreeCached(getSiteSettingsKey());
}

const loadProductTypeCached = createCachedFunction(
  async (id: string) => {
    await connectMongoose();
    return ProductTypeModel.findById(id).lean();
  },
  (id: string) => ['product-type-by-id', id],
  (id: string) => [TAGS.PRODUCT_TYPE(id), TAGS.CATALOG],
);

export async function loadProductType(id: string): Promise<Lean<ProductTypeDocument> | null> {
  return loadProductTypeCached(id);
}

const loadProductBySlugCached = createCachedFunction(
  async (slug: string) => {
    await connectMongoose();
    return ProductModel.findOne({ slug, status: { $ne: 'archived' } }).lean();
  },
  (slug: string) => ['product-by-slug', slug],
  (slug: string) => [TAGS.PRODUCT(slug), TAGS.CATALOG],
);

export async function loadProductBySlug(slug: string): Promise<Lean<ProductDocument> | null> {
  return loadProductBySlugCached(slug);
}

const loadProductsCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return ProductModel.find(scopedToSite({ status: 'active' }, siteKey))
      .sort({ createdAt: -1 })
      .lean();
  },
  (siteKey: string) => ['product-list', siteKey],
  (siteKey: string) => [TAGS.CATALOG, `${TAGS.PRODUCT_LIST}:${siteKey}`, TAGS.PRODUCT_LIST],
);

export async function loadActiveProducts(): Promise<Lean<ProductDocument>[]> {
  return loadProductsCached(getSiteSettingsKey());
}

/**
 * Brand names in use, most-stocked first.
 *
 * `brand` is a free-text field on the product (there is no Brand entity and no
 * logo anywhere), so the homepage rail is built from whatever operators have
 * actually typed. Grouped case-insensitively on a trimmed value because the same
 * brand is routinely entered with different casing or stray whitespace, which
 * would otherwise show up as two tiles for one brand.
 */
const loadTopBrandsCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    const rows = await ProductModel.aggregate<{ _id: string; name: string; count: number }>([
      { $match: scopedToSite({ status: 'active', brand: { $type: 'string', $ne: '' } }, siteKey) },
      { $project: { trimmed: { $trim: { input: '$brand' } } } },
      { $match: { trimmed: { $ne: '' } } },
      {
        $group: { _id: { $toLower: '$trimmed' }, name: { $first: '$trimmed' }, count: { $sum: 1 } },
      },
      { $sort: { count: -1, name: 1 } },
      { $limit: 16 },
    ]);
    return rows.map((row) => ({ name: row.name, count: row.count }));
  },
  (siteKey: string) => ['top-brands', siteKey],
  (siteKey: string) => [TAGS.CATALOG, `${TAGS.PRODUCT_LIST}:${siteKey}`, TAGS.PRODUCT_LIST],
);

export type HomeBrand = { name: string; count: number; mediaId: string | null };

const loadCuratedBrandsCached = createCachedFunction(
  async () => {
    await connectMongoose();
    return BrandModel.find({ active: { $ne: false } })
      .sort({ position: 1, name: 1 })
      .lean<{ _id: unknown; name: string; slug: string; mediaId?: unknown }[]>();
  },
  () => ['curated-brands'],
  () => [TAGS.BRANDS],
);

/**
 * Brands for the homepage rail.
 *
 * Two sources, in priority order. If an operator has curated brands in the admin
 * they win outright — that is the only place a logo can come from, and their
 * order is deliberate. With none curated it falls back to the names typed into
 * `Product.brand`, which is what the rail showed before brands had their own
 * model, so the section never silently empties.
 *
 * Product counts are attached either way so a curated brand can still show how
 * many items it has.
 */
export async function loadTopBrands(): Promise<HomeBrand[]> {
  const [curated, derived] = await Promise.all([
    loadCuratedBrandsCached(),
    loadTopBrandsCached(getSiteSettingsKey()),
  ]);

  const countBySlug = new Map(derived.map((row) => [row.name.trim().toLowerCase(), row.count]));

  if (curated.length > 0) {
    return curated.map((brand) => ({
      name: brand.name,
      count: countBySlug.get(brand.slug) ?? 0,
      mediaId: brand.mediaId ? String(brand.mediaId) : null,
    }));
  }

  return derived.map((row) => ({ name: row.name, count: row.count, mediaId: null }));
}

const loadBlogCategoriesCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return BlogCategoryModel.find({ siteKey }).sort({ depth: 1, position: 1 }).lean();
  },
  (siteKey: string) => ['blog-categories', siteKey],
  () => [TAGS.BLOG_CATEGORY_TREE],
);

export async function loadBlogCategories(): Promise<Lean<BlogCategoryDocument>[]> {
  return loadBlogCategoriesCached(currentSiteKey());
}

const loadBlogPostsCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return BlogPostModel.find(scopedSiteRecord({ status: 'published' }, siteKey))
      .sort({ publishedAt: -1 })
      .lean();
  },
  (siteKey: string) => ['blog-posts', siteKey],
  () => [TAGS.BLOG_LIST],
);

export async function loadPublishedBlogPosts(): Promise<Lean<BlogPostDocument>[]> {
  return loadBlogPostsCached(currentSiteKey());
}

const loadBlogPostBySlugCached = createCachedFunction(
  async (siteKey: string, slug: string) => {
    await connectMongoose();
    return BlogPostModel.findOne(scopedSiteRecord({ slug, status: 'published' }, siteKey)).lean();
  },
  (siteKey: string, slug: string) => ['blog-post-by-slug', siteKey, slug],
  (_siteKey: string, slug: string) => [TAGS.BLOG_POST(slug), TAGS.BLOG_LIST],
);

export async function loadBlogPostBySlug(slug: string): Promise<Lean<BlogPostDocument> | null> {
  return loadBlogPostBySlugCached(currentSiteKey(), slug);
}

const loadPublishedPagesCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return PageModel.find(scopedSiteRecord({ status: 'published' }, siteKey))
      .sort({ publishedAt: -1 })
      .lean();
  },
  (siteKey: string) => ['pages', siteKey],
  () => [TAGS.PAGE_LIST],
);

export async function loadPublishedPages(): Promise<Lean<PageDocument>[]> {
  return loadPublishedPagesCached(currentSiteKey());
}

const loadPageBySlugCached = createCachedFunction(
  async (siteKey: string, slug: string) => {
    await connectMongoose();
    return PageModel.findOne(scopedSiteRecord({ slug, status: 'published' }, siteKey)).lean();
  },
  (siteKey: string, slug: string) => ['page-by-slug', siteKey, slug],
  (_siteKey: string, slug: string) => [TAGS.PAGE(slug)],
);

export async function loadPageBySlug(slug: string): Promise<Lean<PageDocument> | null> {
  return loadPageBySlugCached(currentSiteKey(), slug);
}

type SlideCacheItem = {
  id: string;
  device: SlideDevice;
  mediaId: string;
  mediaDesktopId?: string;
  mediaMobileId?: string;
  href: string;
  createdAt: string;
  updatedAt: string;
};

function stringifyObjectId(value: unknown): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.toString();
}

const loadSlidesCached = createCachedFunction(
  async (siteKey: string, placement: string) => {
    await connectMongoose();
    // `active: { $ne: false }` rather than `active: true`: documents created
    // before the field existed have no `active` key at all, and an equality
    // match would hide every one of them.
    // Slides created before placements existed have no `placement` field. They
    // belonged to the homepage hero at the time, so include them only in that
    // default slot; querying with `{ placement: 'home-hero' }` alone silently
    // dropped every legacy campaign despite the mapper's fallback below.
    const placementFilter =
      placement === DEFAULT_SLIDE_PLACEMENT
        ? {
            $or: [
              { placement },
              { placement: { $exists: false } },
              { placement: null },
              { placement: '' },
            ],
          }
        : { placement };
    const slides = await SlideModel.find(
      scopedSiteRecord({ ...placementFilter, active: { $ne: false } }, siteKey),
    )
      .sort({ position: 1, createdAt: -1 })
      .lean<SlideDocument[]>();
    return slides
      .map<SlideCacheItem | null>((slide) => {
        const device = isSlideDevice(slide.device) ? slide.device : DEFAULT_SLIDE_DEVICE;
        const legacyMediaId = stringifyObjectId(slide.mediaId);
        const rawDesktopId = stringifyObjectId(slide.mediaDesktopId);
        const rawMobileId = stringifyObjectId(slide.mediaMobileId);
        const hasDeviceArtwork = Boolean(rawDesktopId || rawMobileId);
        const mediaDesktopId =
          rawDesktopId ?? (!hasDeviceArtwork ? (legacyMediaId ?? undefined) : undefined);
        const mediaMobileId =
          rawMobileId ?? (!hasDeviceArtwork ? (legacyMediaId ?? undefined) : undefined);
        const mediaId = legacyMediaId ?? mediaDesktopId ?? mediaMobileId;

        if (!mediaId) {
          return null;
        }

        return {
          id: slide._id.toString(),
          device,
          mediaId,
          mediaDesktopId,
          mediaMobileId,
          href: slide.href,
          createdAt:
            slide.createdAt instanceof Date
              ? slide.createdAt.toISOString()
              : new Date(slide.createdAt).toISOString(),
          updatedAt:
            slide.updatedAt instanceof Date
              ? slide.updatedAt.toISOString()
              : new Date(slide.updatedAt).toISOString(),
        };
      })
      .filter((slide): slide is SlideCacheItem => Boolean(slide));
  },
  (siteKey: string, placement: string) => ['slides', siteKey, placement],
  () => [TAGS.SLIDES],
);

export async function loadSlides(
  placement: SlidePlacement = 'home-hero',
): Promise<SlideCacheItem[]> {
  return loadSlidesCached(currentSiteKey(), placement);
}

const loadMetaOverrideCached = createCachedFunction(
  async (slug: string) => {
    await connectMongoose();
    return MetaOverrideModel.findOne({ slug }).lean();
  },
  (slug: string) => ['meta-override-by-slug', slug],
  (slug: string) => [TAGS.META(slug)],
);

export async function loadMetaOverride(slug: string): Promise<Lean<MetaOverrideDocument> | null> {
  return loadMetaOverrideCached(slug);
}

const loadOffersCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return OfferModel.find(siteRecordVisibilityFilter(siteKey)).lean();
  },
  (siteKey: string) => ['offers', siteKey],
  () => [TAGS.OFFERS],
);

export async function loadOffers(): Promise<Lean<OfferDocument>[]> {
  return loadOffersCached(currentSiteKey());
}

const loadTransportCached = createCachedFunction(
  async (siteKey: string) => {
    await connectMongoose();
    return TransportModel.find({ $and: [{ isActive: true }, siteRecordVisibilityFilter(siteKey)] })
      .sort({ createdAt: -1 })
      .lean();
  },
  (siteKey: string) => ['transport-list', siteKey],
  () => [TAGS.TRANSPORT],
);

export async function loadActiveTransports(): Promise<Lean<TransportDocument>[]> {
  return loadTransportCached(currentSiteKey());
}

const loadPopularProductsCached = createCachedFunction(
  async () => {
    await connectMongoose();
    return await getPopularProducts({ page: 1, perPage: 16 });
  },
  () => ['popular-home-v3-media-refresh'],
  () => [TAGS.PRODUCT_LIST],
);

export async function loadPopularProducts() {
  return loadPopularProductsCached();
}

const loadDiscountProductsCached = createCachedFunction(
  async () => {
    await connectMongoose();
    return await getDiscountProducts({ page: 1, perPage: 16 });
  },
  () => ['discount-home-v3-media-refresh'],
  () => [TAGS.PRODUCT_LIST],
);

export async function loadDiscountProducts() {
  return loadDiscountProductsCached();
}

const loadNewestProductsCached = createCachedFunction(
  async () => {
    await connectMongoose();
    return await getNewestProducts({ page: 1, perPage: 12 });
  },
  () => ['newest-v2-media-refresh'],
  () => [TAGS.PRODUCT_LIST],
);

export async function loadNewestProducts() {
  return loadNewestProductsCached();
}

export { revalidateTag, revalidatePath };
