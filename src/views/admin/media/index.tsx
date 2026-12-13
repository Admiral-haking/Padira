'use client';

import { useMemo } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';
import MediaBrowser from './components/media-browser';
import type { MediaFilterState, MediaListItem } from './types';

const PAGE_SIZE = 24;

type MediaApiResponse = {
  items: MediaListItem[];
  filters: MediaFilterState;
  page: number;
  pages: number;
  total: number;
  pageSize: number;
};

const fetcher = async (url: string): Promise<MediaApiResponse> => {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = (await response.text().catch(() => '')) || response.statusText;
    throw new Error(message);
  }
  return response.json();
};

interface MediaAdminViewProps {
  page?: number;
  q?: string;
  scope?: string;
  kind?: string;
  owner?: string;
}

export default function MediaAdminView({ page, q, scope, kind, owner }: MediaAdminViewProps) {
  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    if (page && page > 1) {
      params.set('page', page.toString());
    }
    if (q && q.trim()) {
      params.set('q', q.trim());
    }
    if (scope && scope !== 'all') {
      params.set('scope', scope);
    }
    if (kind && kind !== 'all') {
      params.set('kind', kind);
    }
    if (owner && owner.trim()) {
      params.set('owner', owner.trim());
    }
    const query = params.toString();
    return `/api/admin/media${query ? `?${query}` : ''}`;
  }, [kind, owner, page, q, scope]);

  const { data, error, isLoading } = useRequestCache(endpoint, fetcher, {
    keepPreviousData: true,
  });

  if (isLoading) {
    return (
      <div
        className="mx-auto w-full max-w-7xl space-y-4 p-4 md:p-8"
        aria-label="در حال بارگذاری رسانه"
      >
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-40 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="aspect-[10/12] w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-7xl p-4 md:p-8">
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          <AlertDescription>
            {error instanceof Error ? error.message : 'خطا در بارگذاری رسانه'}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const payload = data ?? {
    items: [],
    filters: { scope: 'all', kind: 'all', q: '', owner: '' },
    page: 1,
    pages: 1,
    total: 0,
    pageSize: PAGE_SIZE,
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 md:p-8">
      <MediaBrowser
        items={payload.items}
        filters={payload.filters}
        page={payload.page}
        pages={payload.pages}
        total={payload.total}
        pageSize={payload.pageSize}
      />
    </div>
  );
}
