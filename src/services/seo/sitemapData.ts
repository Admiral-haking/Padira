import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';
import { scopedSiteRecord, scopedToSite } from '@/services/settings/siteScope';
import { BlogPostModel } from '@/models/content/BlogPost';
import { PageModel } from '@/models/content/Page';
import { MetaOverrideModel } from '@/models/seo/MetaOverride';

/**
 * Route keys (matching MetaOverride.slug, e.g. "/product/foo") that are flagged
 * noindex. The sitemap must exclude these — listing a noindex URL in the sitemap
 * sends Google a conflicting signal and wastes crawl budget.
 */
export async function loadNoindexRouteSlugs(): Promise<Set<string>> {
  await connectMongoose();
  const rows = await MetaOverrideModel.find({ 'seo.noindex': true }).select({ slug: 1 }).lean();
  return new Set(rows.map((row: any) => String(row.slug)));
}

/**
 * Map of MetaOverride route key (e.g. "/product/foo") -> persisted SEO score, so
 * the sitemap can nudge a page's priority by how well it's optimised. Empty map on
 * any failure — sitemap generation must never throw on this.
 */
export async function loadSeoScores(): Promise<Map<string, number>> {
  try {
    await connectMongoose();
    const rows = await MetaOverrideModel.find({ score: { $ne: null } })
      .select({ slug: 1, score: 1 })
      .lean();
    return new Map(rows.map((row: any) => [String(row.slug), Number(row.score)]));
  } catch {
    return new Map();
  }
}

export type SitemapProduct = {
  slug?: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export type SitemapBlogPost = {
  slug?: string;
  createdAt?: Date;
  updatedAt?: Date;
  publishedAt?: Date;
};

export type SitemapPage = {
  slug?: string;
  createdAt?: Date;
  updatedAt?: Date;
  publishedAt?: Date;
};

export async function loadSitemapProducts(): Promise<SitemapProduct[]> {
  await connectMongoose();
  // Site-scoped: each storefront's sitemap must list only its own products,
  // otherwise پادیرا would advertise پادیرا-exclusive URLs to search engines.
  return (await ProductModel.find(scopedToSite({ status: 'active' }))
    .select({ slug: 1, createdAt: 1, updatedAt: 1 })
    .lean<SitemapProduct>()) as SitemapProduct[];
}

export async function loadSitemapBlogPosts(): Promise<SitemapBlogPost[]> {
  await connectMongoose();
  return (await BlogPostModel.find(scopedSiteRecord({ status: 'published' }))
    .sort({ publishedAt: -1 })
    .select({ slug: 1, createdAt: 1, updatedAt: 1, publishedAt: 1 })
    .lean<SitemapBlogPost>()) as SitemapBlogPost[];
}

export async function loadSitemapPages(): Promise<SitemapPage[]> {
  await connectMongoose();
  return (await PageModel.find(scopedSiteRecord({ status: 'published' }))
    .sort({ publishedAt: -1 })
    .select({ slug: 1, createdAt: 1, updatedAt: 1, publishedAt: 1 })
    .lean<SitemapPage>()) as SitemapPage[];
}
