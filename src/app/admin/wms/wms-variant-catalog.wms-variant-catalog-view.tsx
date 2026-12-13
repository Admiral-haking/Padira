'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ImageOff, ListFilter } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  attributeText,
  numberFormatter,
  type VariantCatalogItem,
} from './wms-variant-catalog';
import type { useWmsVariantCatalogController } from './wms-variant-catalog.wms-variant-catalog-controller';

type Model = ReturnType<typeof useWmsVariantCatalogController>;

export function renderWmsVariantCatalog(model: Model) {
  const {
    data,
    q,
    setQ,
    status,
    setStatus,
    stock,
    setStock,
    image,
    setImage,
    sort,
    setSort,
    page,
    setPage,
    loading,
    error,
  } = model;
  const pageCount = Math.max(Math.ceil((data?.total ?? 0) / 24), 1);

  return (
    <Card className="overflow-hidden py-0" dir="rtl">
      <CardHeader className="space-y-4 border-b p-4">
        <div className="flex items-center gap-3">
          <ListFilter aria-hidden="true" className="size-6 text-primary" />
          <div>
            <h2 className="text-lg font-black">لیست کامل واریانت‌ها</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              جستجو، فیلتر پیشرفته، تصویر باکیفیت و دسترسی سریع به ویرایش
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            className="lg:col-span-1"
            aria-label="جستجوی نام، برند، SKU، بارکد یا رنگ"
            placeholder="جستجوی نام، برند، SKU، بارکد یا رنگ"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
          <label className="space-y-1.5 text-sm font-medium">
            <span>وضعیت</span>
            <select
              className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">همه</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
              <option value="draft">پیش‌نویس</option>
              <option value="archived">آرشیو</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>موجودی</span>
            <select
              className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={stock}
              onChange={(event) => setStock(event.target.value)}
            >
              <option value="all">همه</option>
              <option value="in_stock">دارای موجودی</option>
              <option value="low_stock">کمبود موجودی</option>
              <option value="out_of_stock">ناموجود</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>تصویر</span>
            <select
              className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={image}
              onChange={(event) => setImage(event.target.value)}
            >
              <option value="all">همه</option>
              <option value="with_image">دارای تصویر</option>
              <option value="missing_image">بدون تصویر</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>مرتب‌سازی</span>
            <select
              className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="updated_desc">جدیدترین تغییر</option>
              <option value="stock_asc">موجودی کم به زیاد</option>
              <option value="stock_desc">موجودی زیاد به کم</option>
              <option value="price_asc">قیمت کم به زیاد</option>
              <option value="price_desc">قیمت زیاد به کم</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">
            کل واریانت‌ها: {numberFormatter.format(data?.stats.totalVariants ?? 0)}
          </Badge>
          <Badge className="bg-emerald-700 text-white">
            موجودی کل: {numberFormatter.format(data?.stats.totalStock ?? 0)}
          </Badge>
          <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-800">
            کمبود: {numberFormatter.format(data?.stats.lowStock ?? 0)}
          </Badge>
          <Badge variant="destructive">
            ناموجود: {numberFormatter.format(data?.stats.outOfStock ?? 0)}
          </Badge>
          <Badge variant="outline">
            بدون تصویر: {numberFormatter.format(data?.stats.missingImages ?? 0)}
          </Badge>
        </div>
      </CardHeader>

      {loading && (
        <div className="h-1 w-full overflow-hidden bg-muted" aria-label="در حال بارگذاری">
          <div className="h-full w-1/3 animate-pulse bg-primary" />
        </div>
      )}
      {error && (
        <div className="px-4 pt-4">
          <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
            {error}
          </Alert>
        </div>
      )}

      <CardContent className="p-0">
        <Table className="min-w-[1180px]">
          <TableHeader>
            <TableRow>
              <TableHead>تصویر</TableHead>
              <TableHead>کالا و مشخصات</TableHead>
              <TableHead>SKU / بارکد</TableHead>
              <TableHead>قیمت</TableHead>
              <TableHead>موجودی</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.items ?? []).map((item) => renderVariantRow(item))}
            {!loading && (data?.items?.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  واریانتی برای این فیلتر پیدا نشد.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

      <div className="flex items-center justify-between gap-3 border-t px-4 py-3" dir="rtl">
        <Button
          type="button"
          variant="outline"
          disabled={page <= 1 || loading}
          onClick={() => setPage((value) => Math.max(value - 1, 1))}
        >
          <ChevronRight aria-hidden="true" />
          قبلی
        </Button>
        <span className="text-sm text-muted-foreground">
          صفحه {numberFormatter.format(page)} از {numberFormatter.format(pageCount)}
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={loading || page >= pageCount}
          onClick={() => setPage((value) => value + 1)}
        >
          بعدی
          <ChevronLeft aria-hidden="true" />
        </Button>
      </div>
    </Card>
  );
}

function renderVariantRow(item: VariantCatalogItem) {
  const imageId = item.image?.originalId || item.image?.id || item.mediaIds?.[0];

  return (
    <TableRow key={item.variantId}>
      <TableCell>
        {imageId ? (
          <div className="relative size-20 overflow-hidden rounded-lg border bg-muted">
            <Image
              src={`/api/media/${imageId}`}
              alt={item.title}
              fill
              sizes="80px"
              className="object-cover"
            />
          </div>
        ) : (
          <div className="flex size-20 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <ImageOff aria-hidden="true" className="size-6" />
          </div>
        )}
      </TableCell>
      <TableCell>
        <div className="space-y-2">
          <p className="font-black">{item.title}</p>
          <p className="text-sm text-muted-foreground">{attributeText(item)}</p>
          <div className="flex flex-wrap gap-1.5">
            {item.brand && <Badge variant="secondary">{item.brand}</Badge>}
            {item.colorName && <Badge variant="secondary">{item.colorName}</Badge>}
            {item.lowStock && (
              <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-800">
                کمبود موجودی
              </Badge>
            )}
          </div>
        </div>
      </TableCell>
      <TableCell>
        <div className="space-y-1">
          <p>{item.sku || '-'}</p>
          <p dir="ltr" className="text-start text-sm text-muted-foreground">
            {item.barcode || '-'}
          </p>
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {numberFormatter.format(item.price?.amount ?? 0)}
        {item.offer?.amount ? (
          <p className="mt-1 text-sm text-emerald-700">
            تخفیف: {numberFormatter.format(item.offer.amount)}
          </p>
        ) : null}
      </TableCell>
      <TableCell>
        <p className="font-black">
          {numberFormatter.format(item.inventory?.quantity ?? 0)}{' '}
          {item.inventory?.trackingUnit || ''}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          حد هشدار: {numberFormatter.format(item.inventory?.lowStockThreshold ?? 0)}
        </p>
      </TableCell>
      <TableCell>
        <div className="space-y-1.5">
          <Badge
            className={
              item.active && item.productStatus === 'active'
                ? 'bg-emerald-700 text-white'
                : 'bg-muted text-muted-foreground'
            }
          >
            {item.active ? 'فعال' : 'غیرفعال'}
          </Badge>
          <Badge variant="outline">{item.productStatus}</Badge>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-col items-start gap-2">
          <Button size="sm" asChild>
            <Link href={item.editUrl}>ویرایش</Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href={item.productUrl} target="_blank" rel="noreferrer">
              صفحه محصول
            </Link>
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
