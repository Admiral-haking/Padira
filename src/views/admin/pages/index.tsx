'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import PageMetrics from './components/PageMetrics';
import PageStatusFilters from './components/PageStatusFilters';
import PageTable from './components/PageTable';
import SearchBox from '@/components/search';

export type PageStatus = 'draft' | 'published' | 'archived';

export interface PageListItem {
  id: string;
  title: string;
  slug: string;
  status: PageStatus;
  publishedAt: string | null;
  updatedAt: string | null;
  publishedAtLabel: string;
  updatedAtLabel: string;
  excerpt: string;
  seoTitle?: string;
}

interface PagesResponseMeta {
  total: number;
  limit: number;
  skip: number;
  statusCounts: Record<PageStatus, number>;
  latestPublishedAt: string | null;
  publishedLastWeek: number;
}

interface PagesResponse {
  data: PageListItem[];
  meta: PagesResponseMeta;
}

const PAGE_SIZE = 15;

function parsePage(value: string | null): number {
  if (!value) return 1;
  const parsed = Number(value);
  if (Number.isNaN(parsed) || parsed < 1) return 1;
  return Math.floor(parsed);
}

function parseStatuses(params: URLSearchParams): PageStatus[] {
  const raw = params.getAll('status');
  if (raw.length === 0) return [];
  const allowed = new Set<PageStatus>(['draft', 'published', 'archived']);
  const normalized = raw
    .map((item) => item.trim().toLowerCase())
    .filter((item): item is PageStatus => allowed.has(item as PageStatus));
  return Array.from(new Set(normalized));
}

function parseQuery(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const DEFAULT_META: PagesResponseMeta = {
  total: 0,
  limit: PAGE_SIZE,
  skip: 0,
  statusCounts: { draft: 0, published: 0, archived: 0 },
  latestPublishedAt: null,
  publishedLastWeek: 0,
};

export default function PagesAdminView() {
  const searchParams = useSearchParams();
  const [pages, setPages] = useState<PageListItem[]>([]);
  const [meta, setMeta] = useState<PagesResponseMeta>(DEFAULT_META);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const page = useMemo(() => parsePage(searchParams?.get('page') || '1'), [searchParams]);
  const statuses = useMemo(() => (searchParams ? parseStatuses(searchParams) : []), [searchParams]);
  const query = useMemo(() => parseQuery(searchParams?.get('q') || ''), [searchParams]);

  const fetchPages = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        params.set('limit', String(PAGE_SIZE));
        params.set('skip', String((page - 1) * PAGE_SIZE));
        params.set('metrics', '1');
        if (query) {
          params.set('q', query);
        }
        statuses.forEach((status) => params.append('status', status));

        const response = await axiosRequest(`/api/pages?${params.toString()}`, {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
          signal,
        });

        if (!response.ok) {
          const message = (await response.text().catch(() => '')) || response.statusText;
          throw new Error(message || 'دریافت لیست صفحات با خطا مواجه شد');
        }

        const json = (await response.json()) as PagesResponse;
        setPages(json.data ?? []);
        setMeta({
          total: json.meta?.total ?? 0,
          limit: json.meta?.limit ?? PAGE_SIZE,
          skip: json.meta?.skip ?? 0,
          statusCounts: json.meta?.statusCounts ?? DEFAULT_META.statusCounts,
          latestPublishedAt: json.meta?.latestPublishedAt ?? null,
          publishedLastWeek: json.meta?.publishedLastWeek ?? 0,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const message = err instanceof Error ? err.message : 'دریافت لیست صفحات با خطا مواجه شد';
        setError(message);
        setPages([]);
        setMeta(DEFAULT_META);
      } finally {
        setLoading(false);
      }
    },
    [page, query, statuses],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchPages(controller.signal);
    return () => controller.abort();
  }, [fetchPages, reloadToken]);

  const currentPage = Math.max(1, page);
  const totalPages = meta.limit > 0 ? Math.max(1, Math.ceil(meta.total / meta.limit)) : 1;

  const handleRefresh = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  return (
    <main className="mx-auto max-w-screen-2xl space-y-6 px-4 py-8">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">مدیریت صفحات</h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            صفحات ثابت سایت را مدیریت، انتشار و بهینه‌سازی کنید. در مجموع{' '}
            {meta.total.toLocaleString('fa-IR')} نتیجه مطابق فیلترهای فعلی یافت شد.
          </p>
        </div>
        <Button asChild size="lg" className="shrink-0">
          <Link href="/admin/pages/save">صفحه جدید</Link>
        </Button>
      </header>

      {error && (
        <Alert className="border-destructive/40 bg-destructive/5 text-destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && (
        <div className="space-y-2" aria-label="در حال بارگذاری صفحات">
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-2 w-2/3" />
        </div>
      )}

      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <PageMetrics
              statusBuckets={meta.statusCounts}
              total={meta.total}
              latestPublishedAt={meta.latestPublishedAt}
              publishedLastWeek={meta.publishedLastWeek}
            />
            <Card className="h-fit">
              <CardHeader>
                <CardTitle className="text-base">جست‌وجوی سریع</CardTitle>
                <CardDescription>صفحات را با عنوان، اسلاگ یا توضیحات سئو پیدا کنید.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <SearchBox
                  onSearchUrl="/admin/pages"
                  initialQuery={query ?? undefined}
                  preserveQueryParams
                  placeholder="عنوان، اسلاگ یا توضیحات سئو"
                />
                <div className="h-px bg-border" />
                <PageStatusFilters
                  currentStatuses={statuses}
                  q={query ?? undefined}
                  counts={meta.statusCounts}
                />
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <PageTable
        pages={pages}
        loading={loading}
        currentPage={currentPage}
        totalPages={totalPages}
        currentStatuses={statuses}
        query={query ?? undefined}
        totalResults={meta.total}
        onRefresh={handleRefresh}
      />
    </main>
  );
}
