import { NextResponse } from 'next/server';

import { buildSitemapRoutes } from '@/services/seo/sitemapRoutes';
import { buildSitemapXml } from '@/services/seo/sitemapXml';

export const revalidate = 3600;

export async function GET(): Promise<NextResponse> {
  // Keep the legacy /sitemap.xml small; full catalogs live under
  // /sitemap-index.xml and /sitemaps/*.xml.
  const xml = buildSitemapXml(await buildSitemapRoutes('static'));

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
