'use client';
import { usePageTableController } from './PageTable.page-table-controller';
import { renderPageTable } from './PageTable.page-table-view';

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

export interface PageTableProps {
  pages: PageListItem[];
  loading: boolean;
  currentPage: number;
  totalPages: number;
  currentStatuses: PageStatus[];
  query?: string;
  totalResults: number;
  onRefresh: () => void;
}

export const STATUS_LABELS: Record<PageStatus, string> = {
  published: 'منتشر شده',
  draft: 'پیش‌نویس',
  archived: 'آرشیوشده',
};

export const STATUS_COLORS: Record<
  PageStatus,
  { border: string; color: 'default' | 'success' | 'warning' }
> = {
  published: {
    border: 'rgba(var(--mui-palette-success-mainChannel) / 0.4)',
    color: 'success',
  },
  draft: {
    border: 'rgba(var(--mui-palette-warning-mainChannel) / 0.4)',
    color: 'warning',
  },
  archived: {
    border: 'rgba(var(--mui-palette-text-primaryChannel) / 0.4)',
    color: 'default',
  },
};

export function buildPageHref(page: number, statuses: PageStatus[], query?: string): string {
  const params = new URLSearchParams();
  if (page > 1) {
    params.set('page', String(page));
  }
  statuses.forEach((status) => params.append('status', status));
  if (query && query.trim()) {
    params.set('q', query.trim());
  }
  const qs = params.toString();
  return qs ? `/admin/pages?${qs}` : '/admin/pages';
}

export default function PageTable({
  pages,
  loading,
  currentPage,
  totalPages,
  currentStatuses,
  query,
  totalResults,
  onRefresh,
}: PageTableProps) {
  const model = usePageTableController({
    pages,
    loading,
    currentPage,
    totalPages,
    currentStatuses,
    query,
    totalResults,
    onRefresh,
  });
  return renderPageTable(model);
}
