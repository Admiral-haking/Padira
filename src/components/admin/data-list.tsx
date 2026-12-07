'use client';

import { Box, Checkbox, Skeleton, Stack, Typography } from '@mui/material';
import { useRef } from 'react';
import type { ReactNode } from 'react';

import { adminCardSx } from './admin-tokens';
import { dataListSx } from './data-list-styles';
import { dataColumnWidth, getSelectionRangeIds } from './data-list-helpers';
import { DataListToolbar } from './data-list-toolbar';
import { DataListHeader } from './data-list-header';
import type {
  DataTableColumnVisibility,
  DataTableErrorState,
  DataTableSort,
} from './data-table-types';

/**
 * Where a cell lands inside the mobile card:
 *
 *   title   — the row headline, spans the card, never labelled
 *   default — a labelled field in the field grid
 *   wide    — a labelled field that always spans the full card width
 *   meta    — secondary information, visible on desktop and mobile
 *   actions — pinned to the card footer above a hairline, never labelled
 */
export type DataColumnRole = 'title' | 'default' | 'wide' | 'meta' | 'actions';

export interface DataColumn<T> {
  key: string;
  /** Desktop column header. */
  header?: ReactNode;
  /** Mobile field label. Defaults to `header`. */
  label?: ReactNode;
  render: (row: T, index: number) => ReactNode;
  role?: DataColumnRole;
  align?: 'start' | 'end' | 'center';
  width?: number | string;
  /** Optional server-side sort key. Rendering remains owned by the caller. */
  sortKey?: string;
  /**
   * Set when the cell renders its own visible label — a `TextField` with a
   * `label`, say. Without this the card printed the field name twice, which is
   * exactly what the variants page did with "موجودی اصلی".
   */
  hideLabel?: boolean;
}

export interface DataListSelection {
  selectedIds: ReadonlySet<string>;
  selectableIds: string[];
  onToggle: (id: string, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
  /** Select or clear the visible range after a Shift-click. */
  onToggleRange?: (ids: string[], checked: boolean) => void;
  /** Accessible name for a row's checkbox, e.g. `انتخاب ${row.title}`. */
  getLabel?: (id: string) => string;
}

export interface AdminDataListProps<T> {
  columns: DataColumn<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => string;
  /** Tints a row that needs attention. Reinforced by a badge in the row itself. */
  getRowTone?: (row: T) => 'critical' | undefined;
  selection?: DataListSelection;
  emptyState?: ReactNode;
  /** Shown instead of rows on a first load; a thin bar on a refresh. */
  loading?: boolean;
  minWidth?: number;
  mobileFieldColumns?: 1 | 2;
  footer?: ReactNode;
  /**
   * Optional full-width panel rendered under a row — the variants page opens
   * per-marketplace controls this way. Return `null` for a collapsed row.
   */
  renderRowDetail?: (row: T) => ReactNode;
  sort?: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  columnVisibility?: DataTableColumnVisibility;
  onColumnVisibilityChange?: (visibility: DataTableColumnVisibility) => void;
  errorState?: DataTableErrorState;
  stickyHeader?: boolean;
  caption?: ReactNode;
  searchSlot?: ReactNode;
  filterSlot?: ReactNode;
  bulkActions?: ReactNode;
  /** Hide the repeated toolbar when the list is embedded inside a grouped view. */
  showToolbar?: boolean;
}

export default function AdminDataList<T>({
  columns,
  rows,
  getRowKey,
  getRowTone,
  selection,
  emptyState,
  loading = false,
  minWidth = 960,
  mobileFieldColumns = 2,
  footer,
  renderRowDetail,
  sort = null,
  onSortChange,
  columnVisibility,
  onColumnVisibilityChange,
  errorState,
  stickyHeader = true,
  caption,
  searchSlot,
  filterSlot,
  bulkActions,
  showToolbar = true,
}: AdminDataListProps<T>) {
  const showSkeleton = loading && rows.length === 0;
  const lastSelectedIndex = useRef<number | null>(null);
  const visibleColumns = columns.filter(
    (column) => column.role === 'actions' || columnVisibility?.[column.key] !== false,
  );
  const effectiveColumnCount = visibleColumns.length + (selection ? 1 : 0);
  const visibleTableMinWidth = Math.max(
    minWidth,
    visibleColumns.reduce(
      (sum, column) =>
        sum + (typeof dataColumnWidth(column) === 'number' ? Number(dataColumnWidth(column)) : 160),
      selection ? 44 : 0,
    ),
  );

  return (
    <Box sx={{ ...adminCardSx, minWidth: 0, overflow: 'hidden' }}>
      {showToolbar ? (
        <DataListToolbar
          caption={caption}
          searchSlot={searchSlot}
          filterSlot={filterSlot}
          bulkActions={bulkActions}
          columns={columns}
          columnVisibility={columnVisibility}
          onColumnVisibilityChange={onColumnVisibilityChange}
          loading={loading}
          hasRows={rows.length > 0}
          errorState={errorState}
        />
      ) : null}
      <Box
        role="region"
        aria-label="فهرست اطلاعات؛ در عرض‌های کم ردیف‌ها کارت می‌شوند و در دسکتاپ ستون‌ها کامل می‌مانند"
        tabIndex={0}
        sx={{
          overflowX: { xs: 'visible', md: 'auto' },
          WebkitOverflowScrolling: 'touch',
          minWidth: 0,
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: -2,
          },
        }}
      >
        <Box
          component="table"
          sx={dataListSx({ minWidth: visibleTableMinWidth, mobileFieldColumns, stickyHeader })}
        >
          {caption ? (
            <Box
              component="caption"
              sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}
            >
              {caption}
            </Box>
          ) : null}
          <DataListHeader
            columns={visibleColumns}
            selection={selection}
            sort={sort}
            onSortChange={onSortChange}
            columnWidth={dataColumnWidth}
          />

          <Box component="tbody" className="admin-body">
            {showSkeleton
              ? Array.from({ length: 5 }).map((_, index) => (
                  <Box component="tr" className="admin-row" key={`skeleton-${index}`}>
                    <Box
                      component="td"
                      className="admin-cell"
                      data-role="title"
                      colSpan={effectiveColumnCount}
                    >
                      <Skeleton variant="rounded" height={44} />
                    </Box>
                  </Box>
                ))
              : rows.flatMap((row, index) => {
                  const id = getRowKey(row, index);
                  const detail = renderRowDetail?.(row);
                  const main = (
                    <Box
                      component="tr"
                      className="admin-row"
                      key={id}
                      data-tone={getRowTone?.(row)}
                      data-selectable={Boolean(selection)}
                    >
                      {selection ? (
                        <Box component="td" className="admin-cell" data-role="select">
                          <Checkbox
                            size="small"
                            checked={selection.selectedIds.has(id)}
                            onChange={(event) => {
                              const checked = event.target.checked;
                              const previous = lastSelectedIndex.current;
                              if (
                                event.nativeEvent instanceof MouseEvent &&
                                event.nativeEvent.shiftKey &&
                                previous !== null &&
                                selection.onToggleRange
                              ) {
                                const start = Math.min(previous, index);
                                const end = Math.max(previous, index);
                                selection.onToggleRange(
                                  getSelectionRangeIds(rows, start, end, getRowKey),
                                  checked,
                                );
                              } else {
                                selection.onToggle(id, checked);
                              }
                              lastSelectedIndex.current = index;
                            }}
                            inputProps={{ 'aria-label': selection.getLabel?.(id) ?? 'انتخاب ردیف' }}
                          />
                        </Box>
                      ) : null}
                      {visibleColumns.map((column) => {
                        const role = column.role ?? 'default';
                        const label = column.label ?? column.header;
                        const labelled =
                          !column.hideLabel && role !== 'title' && role !== 'actions';
                        return (
                          <Box
                            component="td"
                            key={column.key}
                            className="admin-cell"
                            data-role={role}
                            data-align={column.align}
                          >
                            {labelled && label ? (
                              <Typography component="span" className="admin-cell-label">
                                {label}
                              </Typography>
                            ) : null}
                            {column.render(row, index)}
                          </Box>
                        );
                      })}
                    </Box>
                  );
                  if (!detail) return [main];
                  return [
                    main,
                    <Box component="tr" className="admin-detail-row" key={`${id}-detail`}>
                      <Box
                        component="td"
                        className="admin-detail-cell"
                        colSpan={effectiveColumnCount}
                      >
                        {detail}
                      </Box>
                    </Box>,
                  ];
                })}
          </Box>
        </Box>
      </Box>

      {!showSkeleton && rows.length === 0 && emptyState ? <Box>{emptyState}</Box> : null}
      {!showSkeleton && rows.length === 0 && errorState ? (
        <Box role="alert" aria-live="polite" sx={{ p: 2 }}>
          {errorState.title}
        </Box>
      ) : null}
      {footer ? (
        <Box sx={{ borderTop: '1px solid', borderColor: 'divider', px: 1.5, py: 1.25 }}>
          {footer}
        </Box>
      ) : null}
    </Box>
  );
}
