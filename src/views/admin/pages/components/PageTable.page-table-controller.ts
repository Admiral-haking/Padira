'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { axiosRequest } from '@/utils/axios-request';
import type { PageListItem } from '..';
import { buildPageHref, type PageTableProps } from './PageTable';

export function usePageTableController({
  pages,
  loading,
  currentPage,
  totalPages,
  currentStatuses,
  query,
  totalResults,
  onRefresh,
}: PageTableProps) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handlePageChange = (page: number) => {
    router.push(buildPageHref(page, currentStatuses, query), { scroll: true });
  };

  const handleDelete = async (page: PageListItem) => {
    const confirmed = window.confirm('آیا از انتقال صفحه «' + page.title + '» به آرشیو مطمئن هستید؟');
    if (!confirmed) return;

    setDeletingId(page.id);
    try {
      const response = await axiosRequest('/api/pages/' + page.id, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        const message = (await response.text().catch(() => '')) || response.statusText;
        throw new Error(message || 'انتقال صفحه به آرشیو با خطا مواجه شد');
      }

      toast.success('صفحه به آرشیو منتقل شد');
      onRefresh();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'انتقال صفحه به آرشیو با خطا مواجه شد';
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  return {
    pages,
    loading,
    currentPage,
    totalPages,
    currentStatuses,
    query,
    totalResults,
    deletingId,
    handlePageChange,
    handleDelete,
  };
}
