import { BookOpenText } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { BlogPostListItem } from '../data';

const DATE_FORMATTER = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
});

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return null;
  return DATE_FORMATTER.format(parsed);
}

type BlogPostCardProps = {
  post: BlogPostListItem;
  featured?: boolean;
  compact?: boolean;
};

export default function BlogPostCard({
  post,
  featured = false,
  compact = false,
}: BlogPostCardProps) {
  const dateLabel = formatDate(post.publishedAt);
  const primaryCategory = post.categories[0];
  const tagPreview = post.tags.slice(0, 2);
  const imageRatio = compact ? 'aspect-[1.65/1]' : featured ? 'aspect-[100/45]' : 'aspect-[100/56]';
  const titleScale = compact ? 'text-sm lg:text-base' : featured ? 'text-xl' : 'text-lg';

  return (
    <article className="h-full">
      <Card className="group h-full gap-0 overflow-hidden rounded-xl border border-border bg-card p-0 text-card-foreground shadow-none transition-colors hover:border-foreground">
        <Link
          href={`/blog/${post.slug}`}
          className="flex h-full flex-col text-inherit no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <div className={`relative w-full shrink-0 overflow-hidden bg-muted ${imageRatio}`}>
            {post.coverImageUrl ? (
              <Image
                src={post.coverImageUrl}
                alt={post.title}
                fill
                unoptimized
                sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 25vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center bg-muted text-accent">
                <div className="flex flex-col items-center gap-2">
                  <BookOpenText aria-hidden="true" className="size-8" />
                  <span className="text-base font-bold">مجله پادیرا</span>
                </div>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-foreground/35" />
            {primaryCategory ? (
              <Badge className="absolute bottom-2 right-2 bg-primary/90 font-semibold text-primary-foreground">
                {primaryCategory.name}
              </Badge>
            ) : null}
          </div>

          <div
            className={`flex w-full flex-1 flex-col items-start ${compact ? 'gap-2 p-3' : 'gap-4 p-4 md:p-5'}`}
          >
            <div className="space-y-1.5">
              {dateLabel ? (
                <p className="text-xs font-medium text-muted-foreground">{dateLabel}</p>
              ) : null}
              <h2
                className={`break-words font-extrabold leading-snug text-foreground ${featured ? 'line-clamp-3' : 'line-clamp-2'} ${compact ? 'min-h-[2.8em]' : ''} ${titleScale}`}
              >
                {post.title}
              </h2>
            </div>

            {!compact && post.excerpt ? (
              <p
                className={`text-sm leading-relaxed text-muted-foreground ${featured ? 'line-clamp-4 min-h-[58px]' : 'line-clamp-3 min-h-[44px]'}`}
              >
                {post.excerpt}
              </p>
            ) : null}

            {!compact && tagPreview.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {tagPreview.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="bg-primary/10 font-medium text-primary"
                  >
                    #{tag}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        </Link>
      </Card>
    </article>
  );
}
