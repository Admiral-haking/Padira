import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

import StoreView, { type StoreViewSearchParams } from '@/views/store';
import { loadStoreCategoryContext } from '@/views/store/data';
import { buildStoreCanonical } from '@/services/seo/facetedSeo';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';

type RouteParams = Promise<{ slug?: string[] | undefined }>;
type SearchParams = Promise<StoreViewSearchParams>;

function normalizeSegments(slug?: string[] | undefined): string[] {
  if (!slug) return [];
  return slug.map((segment) => segment.trim()).filter((segment) => segment.length > 0);
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: RouteParams;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const [resolvedParams, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const segments = normalizeSegments(resolvedParams.slug);
  const path = segments.join('/');
  try {
    const context = await loadStoreCategoryContext(segments);
    const { canonical, noindex } = buildStoreCanonical(
      `/store/${context.active.path || path}`,
      resolvedSearchParams,
    );
    const { metadata } = await generatePageMetadata({
      slug: `/store/${context.active.path || path}`,
      entitySeo: {
        title: context.active.seoTitle,
        description: context.active.seoDescription,
        noindex,
      },
      defaults: {
        title: context.active.name,
        description: context.active.seoDescription ?? context.root.seoDescription,
        canonical,
        noindex,
      },
    });
    return metadata;
  } catch {
    const { metadata } = await generatePageMetadata({ slug: '/store' });
    return metadata;
  }
}

export default async function Page({
  params,
  searchParams,
}: {
  params: RouteParams;
  searchParams: SearchParams;
}) {
  const [resolvedParams, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const segments = normalizeSegments(resolvedParams.slug);
  if (segments.length === 0) {
    notFound();
  }

  try {
    const context = await loadStoreCategoryContext(segments);
    return <StoreView searchParams={await resolvedSearchParams} context={context} />;
  } catch (error) {
    notFound();
  }
}
