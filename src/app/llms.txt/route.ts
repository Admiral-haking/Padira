import {
  loadSiteInfo,
  loadCategoryTree,
  loadPublishedPages,
  loadPublishedBlogPosts,
  loadPopularProducts,
} from '@/lib/cache';
import { resolveSiteBaseUrl } from '@/seo/utils/url';
import { resolveStoreName } from '@/services/settings/storeName';

export const runtime = 'nodejs';
// Cache for an hour — the catalogue map doesn't change minute to minute.
export const revalidate = 3600;

/**
 * /llms.txt — a curated, plain-text site map for AI assistants and answer engines
 * (ChatGPT, Perplexity, Gemini, Claude…). The emerging llms.txt convention: a
 * concise, link-rich Markdown overview an LLM can read to understand the site and
 * cite the right pages, instead of crawling raw HTML. We build it from real store
 * data: the brand, top categories, key pages and the most popular products.
 *
 * Mirrors robots.ts/sitemap.ts: a Next route handler, no model imports (cache
 * loaders only), best-effort with safe fallbacks so it never errors.
 */
export async function GET(): Promise<Response> {
  const baseUrl = (resolveSiteBaseUrl()?.toString() || 'http://62.3.41.87').replace(/\/+$/, '');

  const [appName, info, categories, pages, posts, popular] = await Promise.all([
    resolveStoreName().catch(() => 'پادیرا'),
    loadSiteInfo().catch(() => null),
    loadCategoryTree().catch((): any[] => []),
    loadPublishedPages().catch((): any[] => []),
    loadPublishedBlogPosts().catch((): any[] => []),
    // loadPopularProducts returns { total, items }, not a flat array.
    loadPopularProducts()
      .then((r: any) => (Array.isArray(r?.items) ? r.items : []))
      .catch((): any[] => []),
  ]);

  const description = info?.description ?? '';

  const lines: string[] = [];
  lines.push(`# ${appName}`);
  lines.push('');
  if (description) {
    lines.push(`> ${description}`);
    lines.push('');
  }
  lines.push(
    `${appName} یک فروشگاه اینترنتی فارسی‌زبان است. این فایل برای دستیارهای هوش مصنوعی فهرستی از مهم‌ترین صفحات سایت را فراهم می‌کند.`,
  );
  lines.push('');

  // Top-level categories (depth 0/1) keep the map focused on the main aisles.
  const topCategories = (categories as any[])
    .filter((c) => c?.path && c?.name && Number(c?.depth ?? 0) <= 1 && c?.isActive !== false)
    .slice(0, 30);
  if (topCategories.length) {
    lines.push('## دسته‌بندی‌ها');
    lines.push('');
    for (const c of topCategories) {
      lines.push(`- [${c.name}](${baseUrl}/store/${c.path})`);
    }
    lines.push('');
  }

  const popularProducts = (popular as any[]).filter((p) => p?.slug && p?.title).slice(0, 20);
  if (popularProducts.length) {
    lines.push('## محصولات پرطرفدار');
    lines.push('');
    for (const p of popularProducts) {
      lines.push(`- [${p.title}](${baseUrl}/product/${p.slug})`);
    }
    lines.push('');
  }

  const blogPosts = (posts as any[]).filter((p) => p?.slug && p?.title).slice(0, 20);
  if (blogPosts.length) {
    lines.push('## مقالات وبلاگ');
    lines.push('');
    for (const p of blogPosts) {
      lines.push(`- [${p.title}](${baseUrl}/blog/${p.slug})`);
    }
    lines.push('');
  }

  const sitePages = (pages as any[]).filter((p) => p?.slug && p?.title).slice(0, 20);
  if (sitePages.length) {
    lines.push('## صفحات');
    lines.push('');
    for (const p of sitePages) {
      lines.push(`- [${p.title}](${baseUrl}/page/${p.slug})`);
    }
    lines.push('');
  }

  lines.push('## پیوندهای کلیدی');
  lines.push('');
  lines.push(`- [فروشگاه](${baseUrl}/store)`);
  lines.push(`- [وبلاگ](${baseUrl}/blog)`);
  lines.push(`- [نقشه سایت (XML)](${baseUrl}/sitemap.xml)`);
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
