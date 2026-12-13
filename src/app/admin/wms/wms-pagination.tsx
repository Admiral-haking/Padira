'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function WmsPagination({
  count,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  rowsPerPageOptions = [10, 25, 50, 100],
}: {
  count: number;
  page: number;
  rowsPerPage: number;
  onPageChange: (page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  rowsPerPageOptions?: number[];
}) {
  const start = count === 0 ? 0 : page * rowsPerPage + 1;
  const end = Math.min(count, (page + 1) * rowsPerPage);
  const lastPage = Math.max(0, Math.ceil(count / rowsPerPage) - 1);

  return (
    <div
      className="flex flex-col gap-3 border-t px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
      dir="rtl"
    >
      <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
        <label className="flex items-center gap-2">
          <span>در هر صفحه</span>
          <select
            aria-label="تعداد ردیف در هر صفحه"
            className="h-9 rounded-md border bg-background px-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            value={rowsPerPage}
            onChange={(event) => onRowsPerPageChange(Number(event.target.value))}
          >
            {rowsPerPageOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <span>
          {start}–{end} از {count}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="صفحهٔ قبل"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
        <span className="min-w-16 text-center text-muted-foreground">
          {page + 1} از {lastPage + 1}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="صفحهٔ بعد"
          disabled={page >= lastPage}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
