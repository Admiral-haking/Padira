'use client';

import { useMemo, useCallback } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import Link from 'next/link';

import { DataTablePagination } from '@/components/admin/data-table-pagination';
import { AdminPage, AdminPageHeader } from '@/components/admin/page-shell';
import { faNumber } from '@/components/admin/admin-tokens';

import ProductsTable from './components/products-table';
import ProductsFilterBar from './components/products-filter-bar';
import {
  buildProductsListUrl,
  parsePageParam,
  parseStatusParams,
  PRODUCTS_PAGE_SIZE,
} from './products-list-data';
import { fetchProducts } from './products-list-api';

export type { ProductListItem } from './products-list-data';

export default function ProductsAdminView() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const page = parsePageParam(searchParams?.get('page'));
  const q = searchParams?.get('q') ?? '';
  const status = parseStatusParams(searchParams?.getAll('status') || []);
  const productTypeId = searchParams?.get('productTypeId') ?? '';

  const apiUrl = useMemo(() => {
    return buildProductsListUrl({ page, q, status, productTypeId });
  }, [page, q, status, productTypeId]);

  const { data, error, isLoading, mutate } = useRequestCache(apiUrl, fetchProducts, {
    revalidateOnFocus: false,
    keepPreviousData: true,
  });

  const products = data?.products ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PRODUCTS_PAGE_SIZE));

  const handleRefresh = useCallback(async () => {
    await mutate();
  }, [mutate]);

  return (
    <AdminPage>
      <AdminPageHeader
        icon={<Inventory2RoundedIcon />}
        title="مدیریت محصولات"
        subtitle={
          total > 0
            ? `${faNumber(total)} محصول در این فهرست — صفحه ${faNumber(page)} از ${faNumber(pages)}`
            : 'محصولات فروشگاه و وضعیت انتشار آن‌ها'
        }
        actions={
          <Button
            LinkComponent={Link}
            href="/admin/catalog/products/save"
            variant="contained"
            color="secondary"
            startIcon={<AddRoundedIcon />}
          >
            محصول جدید
          </Button>
        }
      />

      <ProductsFilterBar q={q} status={status} productTypeId={productTypeId} />

      <ProductsTable
        products={products}
        page={page}
        pageSize={PRODUCTS_PAGE_SIZE}
        onRefresh={handleRefresh}
        loading={isLoading}
        error={error}
      />

      <DataTablePagination
        page={page}
        pageSize={PRODUCTS_PAGE_SIZE}
        total={total}
        onPageChange={(nextPage) => {
          const params = new URLSearchParams(searchParams?.toString());
          if (nextPage <= 1) params.delete('page');
          else params.set('page', String(nextPage));
          const query = params.toString();
          router.push(query ? `/admin/catalog/products?${query}` : '/admin/catalog/products');
        }}
      />
    </AdminPage>
  );
}
