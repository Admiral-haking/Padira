import SearchView from '@/views/search';
import { Metadata } from 'next';
import { Suspense } from 'react';
import { buildSearchCanonical } from '@/services/seo/facetedSeo';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';

export async function generateMetadata({ searchParams }: any): Promise<Metadata> {
  const { q } = await searchParams;
  const query = typeof q === 'string' && q.trim() ? q.trim() : 'فروشگاه';
  const { canonical, noindex } = buildSearchCanonical();
  const { metadata } = await generatePageMetadata({
    slug: '/search',
    defaults: {
      title: `جست‌وجو: ${query}`,
      description: 'جست‌وجو در فروشگاه ما',
      canonical,
      noindex,
    },
  });

  return metadata;
}

export default function Page() {
  return (
    <Suspense>
      <SearchView />
    </Suspense>
  );
}
