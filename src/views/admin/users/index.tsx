'use client';

import { useMemo } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

import UsersTable from './components/users-table';
import SearchBox from '@/components/search';
import AppPagination from '@/components/search/pagination';
import Splash from '@/components/splash';
import { apiFetch } from '@/utils/api';

type UsersResponse = {
  users?: Array<Record<string, any>>;
  total?: number;
  page?: number;
  pages?: number;
  limit?: number;
};

const fetcher = async (url: string): Promise<UsersResponse> => {
  return apiFetch(url, {}, 'خطا در دریافت کاربران');
};

export default function UsersAdminView({ page, q }: { page: number; q?: string }) {
  const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    params.set('page', safePage.toString());
    params.set('limit', '50');
    const query = q?.trim();
    if (query) {
      params.set('q', query);
    }
    return `/api/admin/users?${params.toString()}`;
  }, [q, safePage]);

  const { data, error, isLoading } = useRequestCache(endpoint, fetcher, {
    keepPreviousData: true,
  });

  if (isLoading) {
    return <Splash />;
  }

  if (error) {
    return (
      <Alert className="border-destructive/30 bg-destructive/5 text-destructive">
        {error instanceof Error ? error.message : 'خطا در دریافت کاربران'}
      </Alert>
    );
  }

  const users = data?.users ?? [];
  const pages = data?.pages ?? 1;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">کاربران</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            مشتریان و دسترسی‌های پنل پادیرا را مدیریت کنید.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/users/save">
            <Plus />
            کاربر جدید
          </Link>
        </Button>
      </header>

      <div>
        <SearchBox onSearchUrl="/admin/users" alwaysShowSearch value={q ?? ''} />
      </div>

      <UsersTable users={users as any} page={safePage} pageSize={data?.limit ?? 50} />

      <div className="flex justify-end py-2">
        <AppPagination page={safePage} pages={pages} />
      </div>
    </div>
  );
}
