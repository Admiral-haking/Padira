'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus, Search } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import CategoriesTable from './components/categories-table';
import { apiFetch } from '@/utils/api';

export type CategoryListItem = {
  id: string;
  name: string;
  slug: string;
  path: string;
  depth: number;
  parentId?: string | null;
  isActive: boolean;
  position?: number;
  childCount: number;
  updatedAt?: string;
  productTypeId?: string | null;
  effectiveProductTypeId?: string | null;
  productTypeName?: string | null;
  productTypeInherited: boolean;
  imageId?: string | null;
  mediaId?: string | null;
};

export default function CategoriesAdminView({ q }: { q?: string }) {
  const router = useRouter();
  const [path, setPath] = useState<string[]>([]);
  const [searchValue, setSearchValue] = useState(q ?? '');

  const parentId = path[path.length - 1];

  useEffect(() => {
    setSearchValue(q ?? '');
  }, [q]);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (q && q.trim()) {
      params.set('q', q.trim());
    }

    params.set('parentId', parentId || 'root');
    const search = params.toString();
    return `/api/admin/catalog/categories${search ? `?${search}` : ''}`;
  }, [q, parentId]);

  const { data, error, isLoading, mutate } = useRequestCache<{ categories: CategoryListItem[] }>(
    query,
    (url: string) => apiFetch(url),
  );
  useEffect(() => {
    mutate(); // re-fetch manually
  }, [parentId]);

  if (error) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Alert className="border-destructive/30 bg-destructive/10 text-destructive">
          {error instanceof Error ? error.message : 'خطا در دریافت داده‌ها'}
        </Alert>
      </main>
    );
  }

  const list = data?.categories ?? [];

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    const normalized = searchValue.trim();
    if (normalized) params.set('q', normalized);
    const queryString = params.toString();
    router.push(`/admin/catalog/categories${queryString ? `?${queryString}` : ''}`);
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-2">
          {!!parentId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPath((current) => current.filter((id) => id !== parentId))}
            >
              <ArrowRight className="size-4" aria-hidden />
              بازگشت
            </Button>
          )}
          <div>
            <p className="text-sm font-semibold text-muted-foreground">کاتالوگ پادیرا</p>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">مدیریت دسته‌بندی‌ها</h1>
          </div>
        </div>
        <div className="flex-1" />
        <Button asChild className="shrink-0">
          <Link href={`/admin/catalog/categories/save?parentId=${parentId ?? ''}`}>
            <Plus className="size-4" aria-hidden />
            دسته‌بندی جدید
          </Link>
        </Button>
      </header>

      <form onSubmit={submitSearch} className="mb-5" role="search">
        <Label htmlFor="category-search" className="sr-only">
          جست‌وجوی دسته‌بندی‌ها
        </Label>
        <div className="relative max-w-xl">
          <Search
            className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id="category-search"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="جست‌وجوی دسته‌بندی‌ها..."
            className="h-11 pe-10"
          />
        </div>
      </form>

      <CategoriesTable
        categories={list}
        onOpen={(id) => setPath((l) => [...l, id])}
        loading={isLoading}
      />
    </main>
  );
}
