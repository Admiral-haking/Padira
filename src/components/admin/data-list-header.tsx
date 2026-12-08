'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

import type { DataColumn, DataListSelection } from './data-list';
import type { DataTableSort, DataTableSortDirection } from './data-table-types';

export function DataListHeader<T>({
  columns,
  selection,
  sort,
  onSortChange,
  columnWidth,
}: {
  columns: DataColumn<T>[];
  selection?: DataListSelection;
  sort: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  columnWidth: (column: DataColumn<T>) => number | string;
}) {
  const visibleColumns = columns.filter((column) => column.role === 'actions' || column.key);
  const changeSort = (column: DataColumn<T>) => {
    if (!onSortChange || !column.sortKey) return;
    const direction: DataTableSortDirection =
      sort?.key === column.sortKey && sort.direction === 'asc' ? 'desc' : 'asc';
    onSortChange({ key: column.sortKey, direction });
  };
  return (
    <thead className="admin-head">
      <tr>
        {selection ? (
          <th style={{ width: 44 }}>
            <Checkbox
              checked={
                selection.selectableIds.length > 0 &&
                selection.selectableIds.every((id) => selection.selectedIds.has(id))
              }
              indeterminate={
                selection.selectableIds.some((id) => selection.selectedIds.has(id)) &&
                !selection.selectableIds.every((id) => selection.selectedIds.has(id))
              }
              disabled={selection.selectableIds.length === 0}
              onChange={(event) => selection.onToggleAll(event.target.checked)}
              aria-label="انتخاب همه"
            />
          </th>
        ) : null}
        {visibleColumns.map((column) => (
          <th
            key={column.key}
            scope="col"
            data-role={column.role}
            style={{ width: columnWidth(column), textAlign: column.align ?? 'start' }}
            aria-sort={
              column.sortKey && sort?.key === column.sortKey
                ? sort.direction === 'asc'
                  ? 'ascending'
                  : 'descending'
                : column.sortKey
                  ? 'none'
                  : undefined
            }
          >
            {column.sortKey && onSortChange ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => changeSort(column)}
                className="min-h-8 justify-start px-2 font-extrabold"
              >
                <span>{column.header}</span>
                {sort?.key === column.sortKey ? (
                  sort.direction === 'asc' ? (
                    <ArrowUp className="size-4" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="size-4" aria-hidden="true" />
                  )
                ) : null}
              </Button>
            ) : (
              column.header
            )}
          </th>
        ))}
      </tr>
    </thead>
  );
}
