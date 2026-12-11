'use server';

import SectionCard from '@/components/section-card';
import BlogPostCard from '@/views/blog/components/post-card';
import { loadBlogIndex } from '@/views/blog/data';
import SectionLink from './section-link';

/** Four fills one desktop row without wrapping to a lonely fifth card. */
const MAX_POSTS = 4;

/**
 * Latest blog posts on the homepage.
 *
 * Reuses `BlogPostCard` rather than restating the card here: the blog index and
 * the homepage should present a post identically, and a second copy would drift.
 */
export default async function BlogRail() {
  const { posts } = await loadBlogIndex({});
  const items = posts.slice(0, MAX_POSTS);
  if (items.length === 0) return null;

  return (
    <SectionCard id="home-blog" title="مجله پادیرا" action={<SectionLink href="/blog" />} flush>
      <div className="flex snap-x snap-proximity items-stretch gap-2 overflow-x-auto overscroll-x-contain px-3 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-4 md:pb-4">
        {items.map((post) => (
          <div
            key={post.id}
            className="min-w-0 shrink-0 basis-[calc((100%_-_2.4px)/1.3)] snap-start sm:basis-[calc((100%_-_10.4px)/2.3)] md:basis-[calc((100%_-_18.4px)/3.3)] lg:basis-[calc((100%_-_24px)/4)]"
          >
            <BlogPostCard post={post} compact />
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
