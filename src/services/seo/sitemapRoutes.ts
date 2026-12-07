import type { MetadataRoute } from 'next';

import type { ProductDocument } from '@/business/model-access/catalog/Product';
import type { CategoryDocument } from '@/business/model-access/catalog/Category';
import type { BlogPostDocument } from '@/business/model-access/content/BlogPost';
import type { PageDocument } from '@/business/model-access/content/Page';
import { loadCategoryTree, loadPublishedBlogPosts, loadPublishedPages } from '@/lib/cache';
import { resolveSiteBaseUrl } from '@/seo/utils/url';
import {
  loadNoindexRouteSlugs,
  loadSeoScores,
  loadSitemapProducts,
} from '@/services/seo/sitemapData';

export type SitemapSection = 'static' | 'products' | 'categories' | 'blog' | 'pages';
export const SITEMAP_SECTIONS: SitemapSection[] = [
  'static',
  'products',
  'categories',
  'blog',
  'pages',
];

type SitemapEntry = MetadataRoute.Sitemap[number];
type LeanProduct = Partial<ProductDocument> & { slug?: string; updatedAt?: unknown };
type LeanCategory = Partial<CategoryDocument> & { path?: unknown; updatedAt?: unknown };
type LeanPost = Partial<BlogPostDocument> & { slug?: string; updatedAt?: unknown };
type LeanPage = Partial<PageDocument> & { slug?: string; updatedAt?: unknown };

export function getSitemapBaseUrl(): string {
  return (resolveSiteBaseUrl()?.toString() || 'http://62.3.41.87').replace(/\/+$/, '');
}

// base priority + up to +0.2 scaled by the page's persisted SEO score (0..100),
// so a well-optimised page ranks a touch above a thin one of the same type.
function priorityWithScore(base: number, scores: Map<string, number>, slug: string): number {
  const score = scores.get(slug);
  if (typeof score !== 'number') return base;
  return Math.min(1, Math.max(0, base + (score / 100) * 0.2));
}

function filterNoindex(
  baseUrl: string,
  routes: SitemapEntry[],
  noindex: Set<string>,
): SitemapEntry[] {
  if (!noindex.size) return routes;
  return routes.filter((route) => {
    const path = route.url.startsWith(baseUrl) ? route.url.slice(baseUrl.length) || '/' : route.url;
    return !noindex.has(path);
  });
}

export async function buildSitemapRouteGroups(): Promise<Record<SitemapSection, SitemapEntry[]>> {
  const baseUrl = getSitemapBaseUrl();
  const [noindex, scores] = await Promise.all([
    loadNoindexRouteSlugs().catch((): Set<string> => new Set()),
    loadSeoScores().catch((): Map<string, number> => new Map()),
  ]);

  const groups: Record<SitemapSection, SitemapEntry[]> = {
    static: await buildSitemapSectionRoutes('static', baseUrl, scores),
    products: await buildSitemapSectionRoutes('products', baseUrl, scores),
    categories: await buildSitemapSectionRoutes('categories', baseUrl, scores),
    blog: await buildSitemapSectionRoutes('blog', baseUrl, scores),
    pages: await buildSitemapSectionRoutes('pages', baseUrl, scores),
  };

  return Object.fromEntries(
    Object.entries(groups).map(([section, routes]) => [
      section,
      filterNoindex(baseUrl, routes, noindex),
    ]),
  ) as Record<SitemapSection, SitemapEntry[]>;
}

export async function buildSitemapRoutes(section?: SitemapSection): Promise<MetadataRoute.Sitemap> {
  if (section) {
    const baseUrl = getSitemapBaseUrl();
    const [routes, noindex, scores] = await Promise.all([
      buildSitemapSectionRoutes(section, baseUrl),
      loadNoindexRouteSlugs().catch((): Set<string> => new Set()),
      loadSeoScores().catch((): Map<string, number> => new Map()),
    ]);
    return filterNoindex(
      baseUrl,
      routes.map((route) => ({
        ...route,
        priority:
          typeof route.priority === 'number'
            ? priorityWithScore(route.priority, scores, new URL(route.url).pathname)
            : route.priority,
      })),
      noindex,
    );
  }

  const groups = await buildSitemapRouteGroups();
  return SITEMAP_SECTIONS.flatMap((key) => groups[key]);
}

async function buildSitemapSectionRoutes(
  section: SitemapSection,
  baseUrl: string,
  scores: Map<string, number> = new Map(),
): Promise<SitemapEntry[]> {
  if (section === 'static') {
    return [
      { url: baseUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },
      {
        url: `${baseUrl}/store`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: priorityWithScore(0.9, scores, '/store'),
      },
      {
        url: `${baseUrl}/torob/products`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.8,
      },
      {
        url: `${baseUrl}/blog`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: priorityWithScore(0.7, scores, '/blog'),
      },
      {
        url: `${baseUrl}/outlet`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: priorityWithScore(0.75, scores, '/outlet'),
      },
      {
        url: `${baseUrl}/compare`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: priorityWithScore(0.65, scores, '/compare'),
      },
      {
        url: `${baseUrl}/social`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: priorityWithScore(0.6, scores, '/social'),
      },
    ];
  }

  if (section === 'products') {
    // Sitemap generation only needs URL metadata. Do not cache full product
    // documents and their variants: large catalogs can exceed Next's 2 MB data
    // cache limit and turn a harmless sitemap request into repeated warnings.
    const products = (await loadSitemapProducts().catch((): LeanProduct[] => [])) as LeanProduct[];
    return products
      .filter((p) => p.slug)
      .map((p) => ({
        url: `${baseUrl}/product/${p.slug}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        changeFrequency: 'weekly' as const,
        priority: priorityWithScore(0.8, scores, `/product/${p.slug}`),
      }));
  }

  if (section === 'categories') {
    const categories = (await loadCategoryTree().catch((): LeanCategory[] => [])) as LeanCategory[];
    return categories
      .filter((c) => c.path && String(c.path).trim())
      .map((c) => ({
        url: `${baseUrl}/store/${c.path}`,
        lastModified: c.updatedAt ? new Date(c.updatedAt) : new Date(),
        changeFrequency: 'weekly' as const,
        priority: priorityWithScore(0.7, scores, `/store/${c.path}`),
      }));
  }

  if (section === 'blog') {
    const blogPosts = (await loadPublishedBlogPosts().catch((): LeanPost[] => [])) as LeanPost[];
    return blogPosts
      .filter((p) => p.slug)
      .map((p) => ({
        url: `${baseUrl}/blog/${p.slug}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        changeFrequency: 'monthly' as const,
        priority: priorityWithScore(0.6, scores, `/blog/${p.slug}`),
      }));
  }

  const pages = (await loadPublishedPages().catch((): LeanPage[] => [])) as LeanPage[];
  return pages
    .filter((p) => p.slug)
    .map((p) => ({
      url: `${baseUrl}/page/${p.slug}`,
      lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
      changeFrequency: 'monthly' as const,
      priority: priorityWithScore(0.5, scores, `/page/${p.slug}`),
    }));
}
