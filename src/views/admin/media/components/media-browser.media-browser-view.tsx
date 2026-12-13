'use client';

import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import AppPagination from '@/components/search/pagination';
import MediaUploadDialog from './media-upload-dialog';
import MediaDetailsDialog from './media-details-dialog';
import type { FilterKind, FilterScope } from '../types';
import { SCOPE_LABELS, KIND_LABELS, MEDIA_SCOPE_OPTIONS, MediaCard } from './media-browser';
import type { useMediaBrowserController } from './media-browser.media-browser-controller';

type Model = ReturnType<typeof useMediaBrowserController>;

export function renderMediaBrowser(model: Model) {
  const {
    items,
    filters,
    page,
    pages,
    searchInput,
    setSearchInput,
    ownerInput,
    setOwnerInput,
    uploadOpen,
    setUploadOpen,
    selectedItem,
    setSelectedItem,
    deletingId,
    handleFilterSubmit,
    handleResetFilters,
    handleScopeChange,
    handleKindChange,
    handleCopy,
    handleDelete,
    relativeSummary,
    defaultUploadScope,
    router,
  } = model;

  return (
    <>
      <div className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-black tracking-tight md:text-3xl">گالری رسانه</h1>
            <p className="mt-1 text-sm text-muted-foreground">{relativeSummary}</p>
          </div>
          <Button onClick={() => setUploadOpen(true)}>آپلود رسانهٔ جدید</Button>
        </header>

        <Card>
          <form onSubmit={handleFilterSubmit}>
            <CardContent className="space-y-4 p-4 md:p-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="media-search">جست‌وجو در نام فایل</Label>
                  <Input
                    id="media-search"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="media-owner">شناسه مالک (اختیاری)</Label>
                  <Input
                    id="media-owner"
                    value={ownerInput}
                    onChange={(event) => setOwnerInput(event.target.value)}
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="media-scope-filter">محدوده</Label>
                  <Select
                    value={filters.scope}
                    onValueChange={(value) => handleScopeChange(value as FilterScope)}
                  >
                    <SelectTrigger id="media-scope-filter">
                      <SelectValue placeholder="انتخاب محدوده" />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        [
                          { value: 'all', label: SCOPE_LABELS.all },
                          { value: 'gallery', label: SCOPE_LABELS.gallery },
                          { value: 'attachment', label: SCOPE_LABELS.attachment },
                          { value: 'avatar', label: SCOPE_LABELS.avatar },
                        ] as Array<{ value: FilterScope; label: string }>
                      ).map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="media-kind-filter">نوع فایل</Label>
                  <Select
                    value={filters.kind}
                    onValueChange={(value) => handleKindChange(value as FilterKind)}
                  >
                    <SelectTrigger id="media-kind-filter">
                      <SelectValue placeholder="انتخاب نوع فایل" />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        [
                          { value: 'all', label: KIND_LABELS.all },
                          { value: 'image', label: KIND_LABELS.image },
                          { value: 'file', label: KIND_LABELS.file },
                        ] as Array<{ value: FilterKind; label: string }>
                      ).map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row sm:justify-end md:px-5">
              <Button type="button" variant="ghost" onClick={handleResetFilters}>
                پاک‌سازی فیلترها
              </Button>
              <Button type="submit" variant="secondary">
                اعمال فیلترها
              </Button>
            </CardFooter>
          </form>
        </Card>

        {items.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 px-5 py-12 text-center">
              <h2 className="text-lg font-semibold">رسانه‌ای برای نمایش وجود ندارد.</h2>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground">
                از دکمهٔ «آپلود رسانهٔ جدید» برای افزودن اولین فایل استفاده کنید یا فیلترهای فعلی را
                تغییر دهید.
              </p>
              <Button variant="outline" onClick={() => setUploadOpen(true)}>
                آپلود رسانه
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {items.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                onCopy={handleCopy}
                onDelete={handleDelete}
                onOpenDetails={setSelectedItem}
                deleting={deletingId === item.id}
              />
            ))}
          </div>
        )}

        {pages > 1 ? <AppPagination page={page} pages={pages} /> : null}
      </div>

      <MediaUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        defaultScope={defaultUploadScope}
        scopeOptions={MEDIA_SCOPE_OPTIONS}
        onUploaded={(count) => {
          toast.success(`${count.toLocaleString('fa-IR')} رسانهٔ جدید افزوده شد.`);
          router.refresh();
        }}
      />

      <MediaDetailsDialog
        open={Boolean(selectedItem)}
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
    </>
  );
}
