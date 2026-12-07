import type { MetadataRoute } from 'next';

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatDate(value: unknown): string | null {
  const date = value instanceof Date ? value : value ? new Date(value as string) : null;
  return date && !Number.isNaN(date.valueOf()) ? date.toISOString() : null;
}

export function buildSitemapXml(routes: MetadataRoute.Sitemap): string {
  const urls = routes.map((route) => {
    const lastmod = formatDate(route.lastModified);
    return [
      '  <url>',
      `    <loc>${escapeXml(route.url)}</loc>`,
      lastmod ? `    <lastmod>${lastmod}</lastmod>` : '',
      route.changeFrequency ? `    <changefreq>${route.changeFrequency}</changefreq>` : '',
      typeof route.priority === 'number'
        ? `    <priority>${route.priority.toFixed(2)}</priority>`
        : '',
      '  </url>',
    ]
      .filter(Boolean)
      .join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
  ].join('\n');
}
