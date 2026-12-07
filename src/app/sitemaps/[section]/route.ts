import { NextRequest, NextResponse } from 'next/server';

import {
  SITEMAP_SECTIONS,
  buildSitemapRoutes,
  type SitemapSection,
} from '@/services/seo/sitemapRoutes';
import { buildSitemapXml } from '@/services/seo/sitemapXml';

export const revalidate = 3600;

type RouteParams = Promise<{ section: string }>;

function normalizeSection(value: string): SitemapSection | null {
  const section = value.replace(/\.xml$/i, '');
  return SITEMAP_SECTIONS.includes(section as SitemapSection) ? (section as SitemapSection) : null;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: RouteParams },
): Promise<NextResponse> {
  const { section: rawSection } = await params;
  const section = normalizeSection(rawSection);
  if (!section) {
    return new NextResponse('Not found', { status: 404 });
  }

  const xml = buildSitemapXml(await buildSitemapRoutes(section));

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
