import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';
import CategoryModel from '@/models/catalog/Category';
import { PageModel } from '@/models/content/Page';
import { BlogPostModel } from '@/models/content/BlogPost';
import { MetaOverrideModel } from '@/models/seo/MetaOverride';
import { scopedSiteRecord, scopedToSite } from '@/services/settings/siteScope';
import type { SeoEntity, SeoSnapshot } from './seoAudit';

// Body text is only context for the LLM; trim hard to keep prompts cheap.
const CONTENT_LIMIT = 600;

function plain(value?: string | null): string {
  return (value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CONTENT_LIMIT);
}

/**
 * Load every auditable entity (active products, published pages & blog posts,
 * categories) with its currently effective SEO — entity fields overlaid with any
 * MetaOverride. The slug is the MetaOverride route key, so the engine can write
 * straight back to the same record the public pages read from.
 */
export async function loadSeoEntities(): Promise<SeoEntity[]> {
  await connectMongoose();

  const [products, categories, pages, posts] = await Promise.all([
    ProductModel.find(scopedToSite({ status: 'active' }))
      .select({ slug: 1, title: 1, description: 1, seoTitle: 1, seoDescription: 1, categoryIds: 1 })
      .limit(5000)
      .lean(),
    CategoryModel.find()
      .select({ slug: 1, path: 1, name: 1, description: 1, seoTitle: 1, seoDescription: 1 })
      .limit(2000)
      .lean(),
    PageModel.find(scopedSiteRecord({ status: 'published' }))
      .select({ slug: 1, title: 1, content: 1, seo: 1 })
      .limit(2000)
      .lean(),
    BlogPostModel.find(scopedSiteRecord({ status: 'published' }))
      .select({ slug: 1, title: 1, excerpt: 1, content: 1, seo: 1 })
      .limit(2000)
      .lean(),
  ]);

  const draft: SeoEntity[] = [];

  for (const p of products as any[]) {
    if (!p.slug) continue;
    draft.push({
      type: 'product',
      id: String(p._id),
      slug: `/product/${p.slug}`,
      title: p.title ?? '',
      content: plain(p.description),
      current: { title: p.seoTitle, description: p.seoDescription },
    });
  }
  for (const c of categories as any[]) {
    // The public store route resolves a category by its full ancestor `path`
    // (e.g. "electronics/phones"), not its single-segment `slug`. Keying the
    // override by anything but `path` means the optimised meta never reaches the
    // page. Fall back to slug only for legacy rows missing a path.
    const routeKey = String(c.path ?? c.slug ?? '').trim();
    if (!routeKey) continue;
    draft.push({
      type: 'category',
      id: String(c._id),
      slug: `/store/${routeKey}`,
      title: c.name ?? '',
      content: plain(c.description),
      current: { title: c.seoTitle, description: c.seoDescription },
    });
  }
  for (const pg of pages as any[]) {
    if (!pg.slug) continue;
    draft.push({
      type: 'page',
      id: String(pg._id),
      slug: `/page/${pg.slug}`,
      title: pg.title ?? '',
      content: plain(pg.content),
      current: { title: pg.seo?.title, description: pg.seo?.description },
    });
  }
  for (const b of posts as any[]) {
    if (!b.slug) continue;
    draft.push({
      type: 'blog',
      id: String(b._id),
      slug: `/blog/${b.slug}`,
      title: b.title ?? '',
      content: plain(b.excerpt || b.content),
      current: { title: b.seo?.title, description: b.seo?.description },
    });
  }

  // Overlay any existing MetaOverride so the audit reflects the real effective SEO.
  const slugs = draft.map((d) => d.slug);
  const overrides = await MetaOverrideModel.find({ slug: { $in: slugs } })
    .select({ slug: 1, seo: 1, managedBy: 1 })
    .lean();
  const bySlug = new Map(overrides.map((o: any) => [o.slug, o]));

  for (const entity of draft) {
    const override = bySlug.get(entity.slug);
    if (override?.seo) {
      const seo = override.seo as SeoSnapshot;
      entity.current = {
        title: seo.title ?? entity.current.title,
        description: seo.description ?? entity.current.description,
        canonical: seo.canonical,
        noindex: seo.noindex,
        jsonLd: seo.jsonLd,
      };
    }
    // Stash who manages the override so the engine can skip manual records.
    (entity as any).managedBy = override?.managedBy ?? null;
  }

  return draft;
}
