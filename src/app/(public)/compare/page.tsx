import type { Metadata } from 'next';

import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import CompareView from '@/views/compare';

export async function generateMetadata(): Promise<Metadata> {
  const { metadata } = await generatePageMetadata({
    slug: '/compare',
    defaults: {
      title: 'مقایسه کالاها',
      description: 'چند کالا را کنار هم مقایسه کنید و سریع‌تر انتخاب کنید.',
      canonical: '/compare',
    },
  });
  return metadata;
}

export default function Page() {
  return <CompareView />;
}
