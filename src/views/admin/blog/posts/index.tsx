'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { FileText, Plus } from 'lucide-react';

import SearchBox from '@/components/search';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import useRequestCache from '@/hooks/use-request-cache';
import type { BlogPostDocument } from '@/business/model-access/content/BlogPost';
import { apiFetch } from '@/utils/api';

import PostsFilters from './components/posts-filters';
import PostsTable from './components/posts-table';

export type BlogPostStatus = BlogPostDocument['status'];

export type BlogCategoryFilterOption = {
  id: string;
  name: string;
  path: string;
  depth: number;
};

export type BlogPostListItem = {
  id: string;
  title: string;
  slug: string;
  status: BlogPostStatus;
  excerpt?: string | null;
  categories: Array<{ id: string; name: string; path: string }>;
  tags: string[];
  coverImageId?: string;
  authorId?: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  createdAt?: string | null;
};

interface BlogPostsAdminViewProps {
  page?: number;
  q?: string | null;
  status?: BlogPostStatus[];
  categoryId?: string | null;
  includeSubtree?: boolean;
}

type PostsApiResponse = {
  posts: BlogPostListItem[];
  total: number;
  page: number;
  pages: number;
  statusCounts: Record<BlogPostStatus, number>;
  categoryOptions: BlogCategoryFilterOption[];
};

const fetcher = async (url: string): Promise<PostsApiResponse> => apiFetch(url);

export default function BlogPostsAdminView({
  page = 1,
  q,
  status,
  categoryId,
  includeSubtree,
}: BlogPostsAdminViewProps) {
  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    if (page && page > 1) params.set('page', page.toString());
    if (q && q.trim()) params.set('q', q.trim());
    if (status?.length) params.set('status', status.join(','));
    if (categoryId) params.set('category', categoryId);
    if (includeSubtree) params.set('subtree', '1');
    const query = params.toString();
    return `/api/admin/blog/posts${query ? `?${query}` : ''}`;
  }, [categoryId, includeSubtree, page, q, status]);

  const { data, error, isLoading } = useRequestCache(endpoint, fetcher, {
    keepPreviousData: true,
  });

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-full max-w-2xl" />
        </div>
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto w-full max-w-7xl px-4 py-8">
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          <AlertTitle>دریافت نوشته‌های وبلاگ انجام نشد</AlertTitle>
          <AlertDescription>
            {error instanceof Error ? error.message : 'خطا در دریافت داده‌ها'}
          </AlertDescription>
        </Alert>
      </main>
    );
  }

  const posts = data?.posts ?? [];
  const total = data?.total ?? 0;
  const pageNumber = data?.page ?? page;
  const totalPages = data?.pages ?? 1;
  const statusCounts = data?.statusCounts ?? { draft: 0, published: 0, archived: 0 };
  const categories = data?.categoryOptions ?? [];

  return (
    <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-primary">مرکز محتوای پادیرا</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">مدیریت نوشته‌های وبلاگ</h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            نوشته‌ها را جست‌وجو، دسته‌بندی و برای انتشار یا آرشیو مدیریت کنید.
          </p>
        </div>
        <Button asChild size="lg" className="shrink-0">
          <Link href="/admin/blog/posts/save">
            <Plus aria-hidden="true" />
            نوشته جدید
          </Link>
        </Button>
      </header>

      <Card>
        <CardHeader className="gap-1">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-base">فهرست محتوا</CardTitle>
          </div>
          <CardDescription>
            {total.toLocaleString('fa-IR')} نوشته در سیستم ثبت شده است.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <SearchBox
              onSearchUrl="/admin/blog/posts"
              placeholder="جست‌وجوی عنوان یا محتوا..."
              value={q ?? ''}
              preserveQueryParams
              containerClassName="max-w-md"
            />
            <div className="w-full xl:max-w-3xl">
              <PostsFilters
                statusCounts={statusCounts}
                selectedStatuses={status ?? []}
                categories={categories}
                selectedCategory={categoryId ?? null}
                includeSubtree={Boolean(includeSubtree)}
              />
            </div>
          </div>
          <PostsTable items={posts} page={pageNumber} pages={totalPages} total={total} />
        </CardContent>
      </Card>
    </main>
  );
}
