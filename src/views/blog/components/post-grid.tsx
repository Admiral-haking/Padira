'use client';

import { BookOpenText } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

import BlogPostCard from './post-card';
import type { BlogPostListItem } from '../data';

type BlogPostGridProps = {
  posts: BlogPostListItem[];
  highlightFirst?: boolean;
  emptyMessage?: string;
  emptyHref?: string;
};

export default function BlogPostGrid({
  posts,
  highlightFirst = false,
  emptyMessage,
  emptyHref,
}: BlogPostGridProps) {
  if (!posts.length) {
    return (
      <Card className="flex min-h-72 flex-col items-center justify-center gap-4 rounded-2xl border-dashed bg-card px-5 py-12 text-center shadow-none">
        <span className="grid size-16 place-items-center rounded-full bg-muted text-accent">
          <BookOpenText aria-hidden="true" className="size-7" />
        </span>
        <h2 className="text-lg font-bold text-foreground">{emptyMessage ?? 'محتوایی یافت نشد'}</h2>
        <p className="max-w-lg text-sm leading-7 text-muted-foreground">
          جست‌وجوی خود را تغییر دهید یا دسته‌بندی دیگری را انتخاب کنید تا راهنماهای بیشتری ببینید.
        </p>
        {emptyHref ? (
          <Button asChild>
            <Link href={emptyHref}>مشاهدهٔ همهٔ مقاله‌ها</Link>
          </Button>
        ) : null}
      </Card>
    );
  }

  const [featured, ...rest] = highlightFirst ? posts : [null, ...posts];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 md:gap-6">
      {featured ? (
        <div className="sm:col-span-2 md:col-span-3">
          <BlogPostCard post={featured} featured />
        </div>
      ) : null}
      {rest.map((post) =>
        post ? (
          <div key={post.id} className="min-w-0">
            <BlogPostCard post={post} />
          </div>
        ) : null,
      )}
    </div>
  );
}
