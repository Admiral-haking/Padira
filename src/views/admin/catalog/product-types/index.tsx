'use client';

import { axiosRequest } from '@/utils/axios-request';
import { JSX, useMemo } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Loader2, Plus } from 'lucide-react';

import SearchBox from '@/components/search';

import ProductTypesTable from './components/product-types-table';

export type ProductTypeListItem = {
  _id: string;
  name: string;
  version?: number;
  attributes: Array<{ key: string; label: string; kind: string }>;
  createdAt?: string;
  updatedAt?: string;
};

type ProductTypesResponse = {
  productTypes?: Array<Record<string, unknown>>;
};

async function fetcher(url: string): Promise<ProductTypesResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = (await response.text().catch(() => '')) || response.statusText;
    throw new Error(message || 'Failed to load product types');
  }
  return (await response.json()) as ProductTypesResponse;
}

function normalizeListItem(input: Record<string, unknown>): ProductTypeListItem | null {
  const id =
    typeof input.id === 'string' ? input.id : typeof input._id === 'string' ? input._id : '';
  const name = typeof input.name === 'string' ? input.name : '';
  if (!id || !name) {
    return null;
  }

  const attributes = Array.isArray(input.attributes)
    ? (input.attributes as unknown[])
        .map((attr) => {
          if (typeof attr !== 'object' || attr === null) {
            return null;
          }
          const record = attr as Record<string, unknown>;
          const key = typeof record.key === 'string' ? record.key : '';
          if (!key) {
            return null;
          }
          const label = typeof record.label === 'string' ? record.label : '';
          const kind = typeof record.kind === 'string' ? record.kind : '';
          return { key, label, kind };
        })
        .filter((attr): attr is { key: string; label: string; kind: string } => attr !== null)
    : [];

  return {
    _id: id,
    name,
    version: typeof input.version === 'number' ? input.version : undefined,
    attributes,
    createdAt: typeof input.createdAt === 'string' ? input.createdAt : undefined,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : undefined,
  } satisfies ProductTypeListItem;
}

export default function ProductTypesAdminView(): JSX.Element {
  const searchParams = useSearchParams();
  const q = (searchParams?.get('q') ?? '').trim();

  const apiUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (q.length > 0) {
      params.set('q', q);
    }
    const queryString = params.toString();
    return queryString ? `/api/catalog/product-types?${queryString}` : '/api/catalog/product-types';
  }, [q]);

  const { data, error, isLoading, mutate } = useRequestCache<ProductTypesResponse>(
    apiUrl,
    fetcher,
    {
      revalidateOnFocus: false,
      keepPreviousData: true,
    },
  );

  const productTypes = useMemo(() => {
    if (!data?.productTypes) {
      return [] as ProductTypeListItem[];
    }
    return data.productTypes
      .map((item) => normalizeListItem(item))
      .filter((item): item is ProductTypeListItem => item !== null);
  }, [data]);

  if (isLoading && !data) {
    return (
      <Loader2
        className="mx-auto my-16 size-7 animate-spin text-primary"
        aria-label="در حال بارگذاری"
      />
    );
  }

  if (error) {
    return (
      <Alert className="border-destructive/30 bg-destructive/5 text-destructive">
        {error.message}
      </Alert>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">انواع محصول</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            قالب ویژگی‌های لوازم قنادی را برای ساخت محصولات آماده مدیریت کنید.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/catalog/product-types/save">
            <Plus />
            نوع محصول جدید
          </Link>
        </Button>
      </header>

      <div>
        <SearchBox onSearchUrl="/admin/catalog/product-types" alwaysShowSearch initialQuery={q} />
      </div>

      <ProductTypesTable
        productTypes={productTypes}
        onRefresh={() => {
          mutate();
        }}
      />
    </div>
  );
}
