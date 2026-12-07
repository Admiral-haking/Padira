import type { Metadata } from 'next';

import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import WishlistView from '@/views/wishlist';

export async function generateMetadata(): Promise<Metadata> {
  const { metadata } = await generatePageMetadata({
    slug: '/wishlist',
    defaults: {
      title: 'علاقه‌مندی‌ها',
      description: 'کالاهای ذخیره‌شده در علاقه‌مندی‌های شما.',
      canonical: '/wishlist',
    },
  });
  return metadata;
}

export default function Page() {
  return <WishlistView />;
}
