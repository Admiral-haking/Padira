import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import BlogPostView from '@/views/blog/post';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import { loadBlogPost, normalizeBlogSlug } from '@/views/blog/data';

type BlogPostPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: Pick<BlogPostPageProps, 'params'>): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = await normalizeBlogSlug(rawSlug);
  if (!slug) {
    notFound();
  }

  const data = await loadBlogPost(slug);
  if (!data) {
    notFound();
  }

  const { metadata } = await generatePageMetadata({
    slug: `/blog/${slug}`,
    entitySeo: (data.post.seo as any) ?? undefined,
    defaults: {
      title: data.post.title,
      description: data.post.excerpt,
      image: data.post.coverImageUrl
        ? { url: data.post.coverImageUrl, alt: data.post.title }
        : undefined,
    },
  });

  return metadata;
}

export default async function Page({ params }: BlogPostPageProps) {
  const { slug: rawSlug } = await params;
  const slug = await normalizeBlogSlug(rawSlug);
  if (!slug) {
    notFound();
  }
  return <BlogPostView slug={slug} />;
}
