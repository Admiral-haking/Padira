import type { ReactNode } from 'react';

export type DataTableSortDirection = 'asc' | 'desc';
export type DataTableSort = { key: string; direction: DataTableSortDirection } | null;
export type DataTableColumnVisibility = Readonly<Record<string, boolean>>;
export type DataTableErrorState = {
  title: ReactNode;
  description?: ReactNode;
  retry?: () => void;
};

export type DataTableState = {
  page: number;
  pageSize: number;
  search: string;
  filters: Readonly<Record<string, string | string[] | undefined>>;
  sort: DataTableSort;
  columnVisibility: DataTableColumnVisibility;
  selectedIds: ReadonlySet<string>;
};
