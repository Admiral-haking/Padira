'use client';

import { Fragment } from 'react';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';

export function DataTablePagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, pageSize)));
  if (pages <= 1) return null;
  const currentPage = Math.min(Math.max(1, page), pages);
  const visiblePages =
    pages <= 7
      ? Array.from({ length: pages }, (_, index) => index + 1)
      : Array.from(new Set([1, currentPage - 1, currentPage, currentPage + 1, pages])).filter(
          (value) => value > 0 && value <= pages,
        );
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 py-1 sm:flex-row">
      <p className="text-xs text-muted-foreground">{total.toLocaleString('fa-IR')} نتیجه</p>
      <Pagination aria-label="صفحه‌بندی جدول">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              aria-disabled={currentPage === 1}
              className={currentPage === 1 ? 'pointer-events-none opacity-50' : undefined}
              onClick={(event) => {
                event.preventDefault();
                if (currentPage > 1) onPageChange(currentPage - 1);
              }}
            />
          </PaginationItem>
          {visiblePages.map((value, index) => {
            const previous = visiblePages[index - 1];
            const needsEllipsis = previous !== undefined && value - previous > 1;
            return (
              <Fragment key={value}>
                {needsEllipsis ? (
                  <PaginationItem>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : null}
                <PaginationItem>
                  <PaginationLink
                    href="#"
                    isActive={value === currentPage}
                    onClick={(event) => {
                      event.preventDefault();
                      onPageChange(value);
                    }}
                  >
                    {value.toLocaleString('fa-IR')}
                  </PaginationLink>
                </PaginationItem>
              </Fragment>
            );
          })}
          <PaginationItem>
            <PaginationNext
              href="#"
              aria-disabled={currentPage === pages}
              className={currentPage === pages ? 'pointer-events-none opacity-50' : undefined}
              onClick={(event) => {
                event.preventDefault();
                if (currentPage < pages) onPageChange(currentPage + 1);
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
