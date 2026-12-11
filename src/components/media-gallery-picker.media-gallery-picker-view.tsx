'use client';

import { Fragment, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, LoaderCircle, Search, X } from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import type { useMediaGalleryPickerController } from './media-gallery-picker.media-gallery-picker-controller';

type Model = ReturnType<typeof useMediaGalleryPickerController>;

const formatFaDate = (iso?: string) => {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short' }).format(new Date(iso));
  } catch {
    return '';
  }
};

export function MediaGalleryPickerView({ model }: { model: Model }) {
  const {
    open,
    onClose,
    multiple,
    maxFiles,
    items,
    loading,
    page,
    setPage,
    pages,
    q,
    setQ,
    debouncedQ,
    selected,
    toggle,
    selectedList,
    confirm,
  } = model;
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const visiblePages =
    pages <= 7
      ? Array.from({ length: pages }, (_, index) => index + 1)
      : Array.from(new Set([1, page - 1, page, page + 1, pages]))
          .filter((value) => value > 0 && value <= pages)
          .sort((left, right) => left - right);

  return createPortal(
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogOverlay className="z-[100] bg-black/50 backdrop-blur-[2px]" />
      <DialogContent
        aria-labelledby="media-gallery-title"
        aria-describedby="media-gallery-description"
        dir="rtl"
        className="z-[101] flex max-h-[88dvh] max-w-4xl flex-col overflow-y-hidden p-0"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="space-y-1">
            <DialogTitle id="media-gallery-title">انتخاب از گالری سایت</DialogTitle>
            <DialogDescription id="media-gallery-description">
              تصاویر ذخیره‌شده را جست‌وجو و انتخاب کنید.
            </DialogDescription>
          </div>
          <DialogClose aria-label="بستن گالری" className="rounded-md p-2 hover:bg-muted">
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <div className="relative">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              dir="rtl"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="جست‌وجو بر اساس نام فایل..."
              aria-label="جست‌وجو در گالری تصاویر"
              className="pr-10"
            />
          </div>

          {loading ? (
            <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
              <LoaderCircle className="size-7 animate-spin text-primary" aria-hidden="true" />
              <span role="status">در حال بارگذاری تصاویر...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="flex min-h-56 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground">
              {debouncedQ ? `برای «${debouncedQ}» تصویری یافت نشد.` : 'تصویری در گالری نیست.'}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3 md:grid-cols-6">
              {items.map((item) => {
                const isSelected = selected.has(item.id);
                const imageLabel = `${item.filename}${item.createdAt ? ` · ${formatFaDate(item.createdAt)}` : ''}`;

                return (
                  <button
                    key={item.id}
                    type="button"
                    title={imageLabel}
                    aria-label={`${imageLabel}${isSelected ? '، انتخاب‌شده' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => toggle(item.id)}
                    className={`group relative aspect-square overflow-hidden rounded-lg border-2 bg-muted/30 outline-none transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      isSelected
                        ? 'border-primary ring-2 ring-primary/20'
                        : 'border-border hover:border-primary/60'
                    }`}
                  >
                    <img
                      src={`/api/media/${item.thumbId || item.id}?type=thumb`}
                      loading="lazy"
                      alt={item.filename}
                      className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    {isSelected ? (
                      <span className="absolute left-2 top-2 rounded-full bg-background p-0.5 text-primary shadow-sm">
                        <CheckCircle2 className="size-5" aria-hidden="true" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          {pages > 1 ? (
            <Pagination aria-label="صفحه‌بندی گالری تصاویر">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    aria-disabled={page <= 1}
                    className={page <= 1 ? 'pointer-events-none opacity-50' : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      if (page > 1) setPage(page - 1);
                    }}
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </PaginationPrevious>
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
                          isActive={value === page}
                          onClick={(event) => {
                            event.preventDefault();
                            setPage(value);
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
                    aria-disabled={page >= pages}
                    className={page >= pages ? 'pointer-events-none opacity-50' : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      if (page < pages) setPage(page + 1);
                    }}
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </PaginationNext>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          ) : null}
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t px-4 py-3 sm:px-6">
          <div className="me-auto space-y-0.5 text-sm">
            <p className="font-medium">
              {selectedList.length > 0
                ? `${selectedList.length.toLocaleString('fa-IR')} تصویر انتخاب شده`
                : 'تصویری انتخاب نشده'}
            </p>
            <p className="text-xs text-muted-foreground">
              {multiple
                ? maxFiles
                  ? `حداکثر ${maxFiles.toLocaleString('fa-IR')} تصویر`
                  : 'امکان انتخاب چند تصویر وجود دارد.'
                : 'یک تصویر انتخاب کنید.'}
            </p>
          </div>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              انصراف
            </Button>
          </DialogClose>
          <Button type="button" onClick={confirm} disabled={!selectedList.length}>
            افزودن{' '}
            {selectedList.length > 0 ? `(${selectedList.length.toLocaleString('fa-IR')})` : ''}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>,
    document.body,
  );
}
