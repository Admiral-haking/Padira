'use client';

import { usePageTableController } from './PageTable.page-table-controller';
import { renderPageTable } from './PageTable.page-table-view';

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

export function buildPageHref(page: number, statuses: PageStatus[], query?: string): string {
  const params = new URLSearchParams();
  if (page > 1) params.set('page', String(page));
  statuses.forEach((status) => params.append('status', status));
  if (query?.trim()) params.set('q', query.trim());
  const queryString = params.toString();
  return queryString ? '/admin/pages?' + queryString : '/admin/pages';
}

export default function PageTable(props: PageTableProps) {
  const model = usePageTableController(props);
  return renderPageTable(model);
}
