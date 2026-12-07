import { NextResponse } from 'next/server';

import { SITEMAP_SECTIONS, getSitemapBaseUrl } from '@/services/seo/sitemapRoutes';

export const revalidate = 3600;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(): Promise<NextResponse> {
  const baseUrl = getSitemapBaseUrl();
  const now = new Date().toISOString();
  const entries = [
    `${baseUrl}/sitemap.xml`,
    ...SITEMAP_SECTIONS.map((section) => `${baseUrl}/sitemaps/${section}.xml`),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (url) => `  <sitemap><loc>${escapeXml(url)}</loc><lastmod>${now}</lastmod></sitemap>`,
    ),
    '</sitemapindex>',
  ].join('\n');

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
