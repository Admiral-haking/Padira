'use client';

import Link from 'next/link';
import { Archive, ExternalLink, FileText, LoaderCircle, Pencil } from 'lucide-react';

import AppPagination from '@/components/search/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { STATUS_LABELS } from './PageTable';
import type { usePageTableController } from './PageTable.page-table-controller';

type Model = ReturnType<typeof usePageTableController>;

const STATUS_STYLES = {
  published: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  draft: 'border-amber-200 bg-amber-50 text-amber-900',
  archived: 'border-border bg-muted text-muted-foreground',
} as const;

export function renderPageTable(model: Model) {
  const {
    pages,
    loading,
    currentPage,
    totalPages,
    totalResults,
    deletingId,
    handlePageChange,
    handleDelete,
  } = model;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="text-lg">لیست صفحات</CardTitle>
        <p className="text-sm text-muted-foreground">
          {totalResults > 0
            ? totalResults.toLocaleString('fa-IR') + ' نتیجه پیدا شد'
            : 'نتیجه‌ای مطابق فیلترهای فعلی یافت نشد'}
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="overflow-x-auto rounded-lg border">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>عنوان</TableHead>
                <TableHead>اسلاگ</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>انتشار</TableHead>
                <TableHead>آخرین به‌روزرسانی</TableHead>
                <TableHead className="text-end">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && pages.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center">
                    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                      در حال بارگذاری صفحات...
                    </span>
                  </TableCell>
                </TableRow>
              )}
              {pages.map((page) => (
                <TableRow key={page.id}>
                  <TableCell>
                    <div className="flex min-w-64 items-center gap-3">
                      <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                        {page.title.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold">{page.title}</p>
                        {page.seoTitle ? (
                          <p className="truncate text-xs text-muted-foreground">عنوان سئو: {page.seoTitle}</p>
                        ) : null}
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {page.excerpt || 'بدون توضیح'}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <code dir="ltr" className="font-mono text-xs">/{page.slug}</code>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={STATUS_STYLES[page.status]}>
                      {STATUS_LABELS[page.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <p className="text-sm">{page.publishedAtLabel}</p>
                      <p className="text-xs text-muted-foreground">
                        {page.publishedAt ? 'دارای تاریخ انتشار' : 'در انتظار انتشار'}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{page.updatedAtLabel}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button asChild size="icon" variant="ghost" title="مشاهده در سایت">
                        <Link
                          href={'/page/' + page.slug}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="مشاهده در سایت"
                        >
                          <ExternalLink />
                        </Link>
                      </Button>
                      <Button asChild size="icon" variant="ghost" title="ویرایش">
                        <Link href={'/admin/pages/save?id=' + page.id} aria-label="ویرایش">
                          <Pencil />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        title="انتقال به آرشیو"
                        aria-label="انتقال به آرشیو"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => handleDelete(page)}
                        disabled={loading || deletingId === page.id}
                      >
                        {deletingId === page.id ? (
                          <LoaderCircle className="animate-spin" />
                        ) : (
                          <Archive />
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {pages.length === 0 && !loading && (
                <TableRow>
                  <TableCell colSpan={6} className="py-14 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                      <div className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
                        <FileText className="size-6" aria-hidden="true" />
                      </div>
                      <p className="font-semibold">صفحه‌ای برای نمایش وجود ندارد</p>
                      <p className="text-sm text-muted-foreground">
                        فیلترها را تغییر دهید یا صفحه جدیدی بسازید.
                      </p>
                      <Button asChild variant="outline">
                        <Link href="/admin/pages/save">ایجاد صفحه جدید</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {pages.length > 0 && totalPages > 1 && (
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-xs text-muted-foreground">
              صفحه {currentPage.toLocaleString('fa-IR')} از {totalPages.toLocaleString('fa-IR')}
            </p>
            <AppPagination
              pages={totalPages}
              page={currentPage}
              onChange={(page) => handlePageChange(page)}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
