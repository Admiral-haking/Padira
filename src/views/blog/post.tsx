import { notFound } from 'next/navigation';
import { Box } from '@mui/material';

import BlogPostContent from './components/post-content';
import BlogPostHero from './components/post-hero';
import BlogPostRelated from './components/post-related';
import { loadBlogPost, type BlogPostListItem, type RelatedPost } from './data';
import { buildBlogPostJsonLd } from './post-jsonld';

const DATE_FORMATTER = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'long' });
const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'long',
  timeStyle: 'short',
});

type BlogPostViewProps = {
  slug: string;
};

function formatDate(value: string | null, withTime = false): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return null;
  return (withTime ? DATE_TIME_FORMATTER : DATE_FORMATTER).format(parsed);
}

function readingMinutes(content: string): number {
  return Math.max(2, Math.round(content.split(/\s+/).length / 200));
}

function toRelatedPosts(related: RelatedPost[]): BlogPostListItem[] {
  return related.map((item) => ({
    id: item.id,
    slug: item.slug,
    title: item.title,
    excerpt: null,
    coverImageUrl: item.coverImageUrl,
    publishedAt: item.publishedAt,
    tags: [],
    categories: [],
  }));
}

export default async function BlogPostView({ slug }: BlogPostViewProps) {
  const data = await loadBlogPost(slug);
  if (!data) notFound();

  const { post, related } = data;
  const jsonLd = await buildBlogPostJsonLd(post);

  return (
    <Box component="article">
      <BlogPostHero
        title={post.title}
        excerpt={post.excerpt}
        coverImageUrl={post.coverImageUrl}
        categories={post.categories}
        publishedLabel={formatDate(post.publishedAt)}
        updatedLabel={formatDate(post.updatedAt, true)}
        readingMinutes={readingMinutes(post.content)}
      />

      <BlogPostContent content={post.content} tags={post.tags} />
      <BlogPostRelated posts={toRelatedPosts(related)} />

      {jsonLd ? (
        <Box
          component="script"
          type="application/ld+json"
          sx={{ display: 'none' }}
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      ) : null}
    </Box>
  );
}
