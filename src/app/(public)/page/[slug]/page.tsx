import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { loadPageBySlug } from '@/lib/cache';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import PageView from '@/views/page';

type PageRouteParams = {
  slug: string;
};

type PageRouteProps = {
  params: Promise<PageRouteParams>;
};

function stripHtml(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function createExcerpt(html: string | null | undefined, limit = 160): string | undefined {
  const text = stripHtml(html);
  if (!text) return undefined;
  if (text.length <= limit) return text;
  return `${text.slice(0, limit - 1)}…`;
}

export async function generateMetadata({
  params,
}: Pick<PageRouteProps, 'params'>): Promise<Metadata> {
  const { slug } = await params;
  if (!slug) {
    notFound();
  }

  const page = await loadPageBySlug(slug);
  if (!page) {
    notFound();
  }

  const fallbackDescription = page.seo?.description ?? createExcerpt(page.content ?? '');

  const { metadata } = await generatePageMetadata({
    slug: `/page/${slug}`,
    entitySeo: (page.seo ?? undefined) as any,
    defaults: {
      title: page.title,
      description: fallbackDescription,
    },
  });

  return metadata;
}

export default async function Page({ params }: PageRouteProps) {
  const { slug } = await params;
  if (!slug) {
    notFound();
  }

  const page = await loadPageBySlug(slug);
  if (!page) {
    notFound();
  }

  // Resolve the effective SEO so structured data the autonomous SEO engine wrote
  // to MetaOverride is actually rendered, falling back to the page's own JSON-LD.
  const { jsonLd } = await generatePageMetadata({
    slug: `/page/${slug}`,
    entitySeo: (page.seo ?? undefined) as any,
    defaults: {
      title: page.title,
      description: page.seo?.description ?? createExcerpt(page.content ?? ''),
    },
  });

  return <PageView page={page} jsonLd={jsonLd ?? page.seo?.jsonLd} />;
}
