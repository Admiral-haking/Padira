'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import useRequestCache from '@/hooks/use-request-cache';
import { apiFetch } from '@/utils/api';
import { includesNormalizedSearch, normalizeSearchText } from '@/utils/text';
import MetaOverridesTable from './components/meta-overrides-table';

export type MetaOverrideListItem = {
  id: string;
  slug: string;
  title?: string;
  description?: string;
  canonical?: string;
  noindex?: boolean;
  updatedAt?: string;
};

type MetaOverridesResponse = {
  data?: Array<Record<string, any>>;
};

const fetcher = async (url: string): Promise<MetaOverridesResponse> => {
  return apiFetch(url, {}, 'خطا در دریافت اطلاعات سئو');
};

function mapOverride(raw: Record<string, any>): MetaOverrideListItem {
  const seo = raw.seo ?? {};
  return {
    id: raw._id?.toString?.() ?? raw.id ?? '',
    slug: raw.slug ?? '',
    title: seo.title ?? undefined,
    description: seo.description ?? undefined,
    canonical: seo.canonical ?? undefined,
    noindex: seo.noindex ?? undefined,
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : undefined,
  };
}

function matchesQuery(item: MetaOverrideListItem, query: string): boolean {
  return (
    includesNormalizedSearch(item.slug, query) ||
    includesNormalizedSearch(item.title, query) ||
    includesNormalizedSearch(item.description, query)
  );
}

export default function MetaOverridesAdminView({ q }: { q?: string }) {
  const { data, error, isLoading } = useRequestCache('/api/seo/meta-overrides', fetcher);

  const items = useMemo<MetaOverrideListItem[]>(() => {
    const list = data?.data ?? [];
    const normalized = list.map(mapOverride);
    const query = normalizeSearchText(q);
    if (!query) {
      return normalized;
    }
    return normalized.filter((item) => matchesQuery(item, query));
  }, [data, q]);

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-4 p-4 md:p-8">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-7xl p-4 md:p-8">
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          <AlertDescription>
            {error instanceof Error ? error.message : 'خطا در دریافت اطلاعات سئو'}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 md:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight md:text-3xl">
            تنظیمات سئو - Meta Overrides
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            عنوان، توضیحات و داده‌های ساختاریافتهٔ صفحات فروشگاه.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/seo/meta-overrides/save">ثبت مرجع جدید</Link>
        </Button>
      </header>

      <form
        action="/admin/seo/meta-overrides"
        method="get"
        className="flex flex-col gap-2 sm:flex-row"
      >
        <Input
          name="q"
          type="search"
          defaultValue={q ?? ''}
          placeholder="جست‌وجو در مسیر، عنوان یا توضیحات"
          aria-label="جست‌وجوی تنظیمات سئو"
          className="sm:max-w-md"
        />
        <Button type="submit" variant="outline">
          جست‌وجو
        </Button>
        {q ? (
          <Button asChild type="button" variant="ghost">
            <Link href="/admin/seo/meta-overrides">پاک‌کردن جست‌وجو</Link>
          </Button>
        ) : null}
      </form>

      <MetaOverridesTable items={items} />
    </div>
  );
}
