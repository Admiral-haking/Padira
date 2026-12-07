import type { Metadata } from 'next';

import BlogView from '@/views/blog';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import type { BlogViewSearchParams } from '@/views/blog/data';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<BlogViewSearchParams>;
}): Promise<Metadata> {
  // Self-canonicalise the list so tracking params / ?page=N don't fragment it.
  // Page 1 (and unparseable page) canonicalises to /blog; deeper pages to ?page=N.
  const sp = await searchParams;
  const rawPage = Array.isArray((sp as Record<string, unknown>)?.page)
    ? (sp as Record<string, string[]>).page[0]
    : ((sp as Record<string, string | undefined>)?.page ?? '');
  const pageNum = Number(rawPage);
  const canonical =
    Number.isFinite(pageNum) && pageNum > 1 ? `/blog?page=${Math.floor(pageNum)}` : '/blog';

  const { metadata } = await generatePageMetadata({
    slug: '/blog',
    defaults: {
      title: 'وبلاگ ',
      description:
        'خبرها، نکات آموزشی و داستان‌های الهام‌بخش ورزشکاران ایران را در مجله دنبال کنید.',
      canonical,
    },
  });
  return metadata;
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<BlogViewSearchParams>;
}) {
  return <BlogView searchParams={await searchParams} />;
}
