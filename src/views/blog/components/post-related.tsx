import { Separator } from '@/components/ui/separator';

import BlogPostCard from './post-card';
import type { BlogPostListItem } from '../data';

type BlogPostRelatedProps = {
  posts: BlogPostListItem[];
};

export default function BlogPostRelated({ posts }: BlogPostRelatedProps) {
  if (posts.length === 0) return null;

  return (
    <section
      aria-labelledby="related-blog-posts"
      className="mx-auto w-full max-w-6xl px-3 pb-6 sm:px-4 md:pb-10"
    >
      <div className="mb-4 flex items-center gap-3">
        <h2 id="related-blog-posts" className="shrink-0 text-lg font-bold text-foreground">
          راهنماهای مرتبط
        </h2>
        <Separator />
      </div>
      <div className="grid gap-4 md:grid-cols-3 md:gap-6">
        {posts.map((item) => (
          <div key={item.id} className="min-w-0">
            <BlogPostCard post={item} compact />
          </div>
        ))}
      </div>
    </section>
  );
}
