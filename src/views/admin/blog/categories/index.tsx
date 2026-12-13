'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { Plus } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import SearchBox from '@/components/search';
import useRequestCache from '@/hooks/use-request-cache';
import { apiFetch } from '@/utils/api';

import CategoriesTable from './components/category-table';

export type BlogCategoryListItem = {
  id: string;
  name: string;
  slug: string;
  path: string;
  depth: number;
  parentId?: string | null;
  isActive: boolean;
  position?: number;
  childCount: number;
  postCount: number;
  updatedAt?: string;
};

export default function BlogCategoriesAdminView({ q }: { q?: string }) {
  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    if (q && q.trim()) params.set('q', q.trim());
    const search = params.toString();
    return `/api/admin/blog/categories${search ? `?${search}` : ''}`;
  }, [q]);

  const { data, error, isLoading } = useRequestCache<{ categories: BlogCategoryListItem[] }>(
    endpoint,
    (url: string) => apiFetch(url),
  );

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-full max-w-2xl" />
        </div>
        <Skeleton className="h-11 w-full max-w-sm" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          <AlertTitle>دریافت دسته‌های وبلاگ انجام نشد</AlertTitle>
          <AlertDescription>
            {error instanceof Error ? error.message : 'خطا در دریافت داده‌ها'}
          </AlertDescription>
        </Alert>
      </main>
    );
  }

  const list = data?.categories ?? [];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 px-4 py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-primary">مرکز محتوای پادیرا</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">مدیریت دسته‌های وبلاگ</h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            {list.length.toLocaleString('fa-IR')} دسته ثبت شده است. دسته‌ها را برای مرتب‌سازی و
            دسترسی بهتر به نوشته‌های آموزشی مدیریت کنید.
          </p>
        </div>
        <Button asChild size="lg" className="shrink-0">
          <Link href="/admin/blog/categories/save">
            <Plus aria-hidden="true" />
            دسته جدید
          </Link>
        </Button>
      </header>

      <SearchBox
        onSearchUrl="/admin/blog/categories"
        placeholder="جست‌وجوی عنوان، اسلاگ یا مسیر..."
        value={q ?? ''}
        containerClassName="max-w-md"
      />

      <CategoriesTable categories={list} />
    </main>
  );
}
