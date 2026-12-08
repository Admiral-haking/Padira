'use client';

import { Columns3 } from 'lucide-react';
import type { ReactNode } from 'react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import type { DataColumn } from './data-list';
import type { DataTableColumnVisibility, DataTableErrorState } from './data-table-types';

export function DataListToolbar<T>({
  caption,
  searchSlot,
  filterSlot,
  bulkActions,
  columns,
  columnVisibility,
  onColumnVisibilityChange,
  loading,
  hasRows,
  errorState,
}: {
  caption?: ReactNode;
  searchSlot?: ReactNode;
  filterSlot?: ReactNode;
  bulkActions?: ReactNode;
  columns: DataColumn<T>[];
  columnVisibility?: DataTableColumnVisibility;
  onColumnVisibilityChange?: (visibility: DataTableColumnVisibility) => void;
  loading: boolean;
  hasRows: boolean;
  errorState?: DataTableErrorState;
}) {
  const hasToolbar = Boolean(
    caption || searchSlot || filterSlot || bulkActions || onColumnVisibilityChange,
  );
  return (
    <>
      {hasToolbar ? (
        <div className="flex items-center justify-between gap-3 px-3 py-2">
          <div className="flex min-w-0 flex-1 flex-col items-stretch gap-2 md:flex-row md:items-center">
            {caption ? <span className="text-xs text-muted-foreground">{caption}</span> : null}
            {searchSlot}
            {filterSlot}
            {bulkActions}
          </div>
          {onColumnVisibilityChange ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="inline-flex size-9 items-center justify-center rounded-md text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="نمایش ستون‌ها"
                title="نمایش ستون‌ها"
              >
                <Columns3 className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <p className="px-3 py-2 text-xs text-muted-foreground">ستون‌های قابل نمایش</p>
                <DropdownMenuSeparator />
                {columns
                  .filter((column) => column.role !== 'actions')
                  .map((column) => {
                    const checked = columnVisibility?.[column.key] !== false;
                    return (
                      <DropdownMenuItem
                        key={column.key}
                        onClick={() =>
                          onColumnVisibilityChange({
                            ...(columnVisibility ?? {}),
                            [column.key]: !checked,
                          })
                        }
                        className="gap-2"
                      >
                        <Switch
                          checked={checked}
                          tabIndex={-1}
                          aria-label={`نمایش ${String(column.header ?? column.key)}`}
                        />
                        <span className="min-w-0 truncate">{column.header}</span>
                      </DropdownMenuItem>
                    );
                  })}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      ) : null}
      {loading && hasRows ? <div className="h-0.5 w-full animate-pulse bg-primary/40" /> : null}
      {errorState && hasRows ? (
        <Alert
          role="alert"
          aria-live="polite"
          className="rounded-none border-x-0 border-b-0 border-destructive/30 bg-destructive/5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{errorState.title}</p>
              {errorState.description ? (
                <p className="text-xs text-muted-foreground">{errorState.description}</p>
              ) : null}
            </div>
            {errorState.retry ? (
              <Button size="sm" variant="outline" onClick={errorState.retry}>
                تلاش دوباره
              </Button>
            ) : null}
          </div>
        </Alert>
      ) : null}
    </>
  );
}
