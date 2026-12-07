'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { PageJumper } from '@/components/search/pagination';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { PageListItem, PageStatus } from '..';
import { PageTableProps, STATUS_LABELS, STATUS_COLORS, buildPageHref } from './PageTable';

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

  const handlePageChange = (_event: ChangeEvent<unknown>, value: number) => {
    router.push(buildPageHref(value, currentStatuses, query), { scroll: true });
  };

  const handleDelete = async (page: PageListItem) => {
    const confirmed = window.confirm(`آیا از انتقال صفحه «${page.title}» به آرشیو مطمئن هستید؟`);
    if (!confirmed) return;

    setDeletingId(page.id);
    try {
      const response = await axiosRequest(`/api/pages/${page.id}`, {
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
    onRefresh,
    router,
    deletingId,
    setDeletingId,
    handlePageChange,
    handleDelete,
  };
}
