'use client';

import { Box, Button, Checkbox } from '@mui/material';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';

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
    <Box component="thead" className="admin-head">
      <Box component="tr">
        {selection ? (
          <Box component="th" sx={{ width: 44 }}>
            <Checkbox
              size="small"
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
              inputProps={{ 'aria-label': 'انتخاب همه' }}
            />
          </Box>
        ) : null}
        {visibleColumns.map((column) => (
          <Box
            component="th"
            key={column.key}
            scope="col"
            data-role={column.role}
            sx={{ width: columnWidth(column), textAlign: column.align ?? 'start' }}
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
                size="small"
                color="inherit"
                onClick={() => changeSort(column)}
                endIcon={
                  sort?.key === column.sortKey ? (
                    sort.direction === 'asc' ? (
                      <ArrowUpwardRoundedIcon fontSize="small" />
                    ) : (
                      <ArrowDownwardRoundedIcon fontSize="small" />
                    )
                  ) : undefined
                }
                sx={{ minHeight: 32, px: 0.5, fontWeight: 800, justifyContent: 'flex-start' }}
              >
                {column.header}
              </Button>
            ) : (
              column.header
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
