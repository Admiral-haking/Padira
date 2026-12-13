'use client';

import { AlertCircle, ArrowLeft, RotateCw, Scale, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  COMPARE_KEY,
  COMPARE_LIMIT,
  FALLBACK_IMAGE,
  formatPrice,
} from '@/components/product/card.shared';
import { axiosRequest, safeJson } from '@/utils/axios-request';

type CompareVariant = {
  id: string;
  title: string;
  sku?: string;
  finalPrice: number;
  originalPrice?: number;
  inventoryQuantity: number;
  attributesSummary?: string;
};

type CompareProduct = {
  id: string;
  slug: string;
  title: string;
  brand?: string;
  categories?: { id: string; name: string; path: string }[];
  hasInventory: boolean;
  variants: CompareVariant[];
};

function readCompareIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COMPARE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0,
    );
  } catch {
    return [];
  }
}

async function fetchProduct(id: string): Promise<CompareProduct | null> {
  const response = await axiosRequest(`/api/catalog/products/${id}`, { cache: 'no-store' });
  if (!response.ok) {
    if (response.status >= 500) throw new Error('compare_product_load_failed');
    return null;
  }
  const data = (await safeJson<{ product?: CompareProduct | null }>(response)) as {
    product?: CompareProduct | null;
  };
  return data.product ?? null;
}

function productImage(product: CompareProduct): string {
  const raw = product.variants?.[0] as { mediaIds?: string[] } | undefined;
  const mediaId = Array.isArray(raw?.mediaIds) ? raw.mediaIds[0] : undefined;
  return mediaId ? `/api/media/${mediaId}` : FALLBACK_IMAGE;
}

function selectPrimaryVariant(product: CompareProduct): CompareVariant | null {
  if (!Array.isArray(product.variants) || product.variants.length === 0) return null;
  const inStock = product.variants.find((variant) => variant.inventoryQuantity > 0);
  return inStock ?? product.variants[0] ?? null;
}

type CompareRow = { product: CompareProduct; primaryVariant: CompareVariant | null };

function CompareProductCard({
  product,
  primaryVariant,
  onRemove,
}: CompareRow & { onRemove: (id: string) => void }) {
  return (
    <Card className="flex min-w-0 flex-[0_0_min(76vw,300px)] snap-start shadow-none md:flex-1">
      <CardContent className="flex h-full flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <Badge
            variant="outline"
            className={
              product.hasInventory
                ? 'border-success/30 bg-success/10 text-success'
                : 'border-border bg-muted text-muted-foreground'
            }
          >
            {product.hasInventory ? 'موجود' : 'ناموجود'}
          </Badge>
          <Button type="button" size="sm" variant="ghost" onClick={() => onRemove(product.id)}>
            <Trash2 aria-hidden="true" /> حذف
          </Button>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[220px] overflow-hidden rounded-lg bg-muted">
          <Image
            src={productImage(product)}
            alt={product.title}
            fill
            sizes="220px"
            className="object-contain p-2"
          />
        </div>

        <Link
          href={`/product/${product.slug}`}
          className="line-clamp-2 min-h-12 font-extrabold leading-6 text-foreground hover:text-primary"
        >
          {product.title}
        </Link>
        {product.brand ? <p className="text-sm text-muted-foreground">برند: {product.brand}</p> : null}
        <div className="space-y-1">
          <p className="text-lg font-black tabular-nums">
            {primaryVariant ? `${formatPrice(primaryVariant.finalPrice)} تومان` : 'بدون قیمت'}
          </p>
          {primaryVariant?.originalPrice && primaryVariant.originalPrice > primaryVariant.finalPrice ? (
            <p className="text-sm text-muted-foreground line-through">
              {formatPrice(primaryVariant.originalPrice)} تومان
            </p>
          ) : null}
        </div>
        <Button asChild className="mt-auto w-full">
          <Link href={`/product/${product.slug}`}>مشاهدهٔ محصول</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function CompareDetailsTable({ rows }: { rows: CompareRow[] }) {
  const fields: Array<{ label: string; getValue: (row: CompareRow) => ReactNode }> = [
    { label: 'برند', getValue: ({ product }) => product.brand || '—' },
    {
      label: 'دسته‌بندی',
      getValue: ({ product }) => product.categories?.map((category) => category.name).join(' / ') || '—',
    },
    {
      label: 'وضعیت موجودی',
      getValue: ({ primaryVariant }) =>
        primaryVariant
          ? primaryVariant.inventoryQuantity > 0
            ? `${primaryVariant.inventoryQuantity} عدد`
            : 'ناموجود'
          : 'بدون تنوع',
    },
    {
      label: 'قیمت فعلی',
      getValue: ({ primaryVariant }) =>
        primaryVariant ? `${formatPrice(primaryVariant.finalPrice)} تومان` : '—',
    },
    {
      label: 'ویژگی‌های اصلی',
      getValue: ({ primaryVariant }) => primaryVariant?.attributesSummary || '—',
    },
  ];

  return (
    <Card className="gap-0 overflow-hidden p-0 shadow-none">
      <Table className="min-w-[760px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky right-0 z-10 min-w-32 bg-card font-black text-foreground">
              ویژگی
            </TableHead>
            {rows.map(({ product }) => (
              <TableHead key={product.id} className="min-w-[220px] font-black text-foreground">
                {product.title}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {fields.map((field) => (
            <TableRow key={field.label}>
              <TableHead className="sticky right-0 z-10 bg-card font-semibold text-foreground">
                {field.label}
              </TableHead>
              {rows.map((row) => (
                <TableCell key={row.product.id} className="align-top leading-6">
                  {field.getValue(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

export default function CompareView() {
  const [ids, setIds] = useState<string[]>([]);
  const [products, setProducts] = useState<CompareProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const syncIds = () => setIds(readCompareIds().slice(0, COMPARE_LIMIT));
    syncIds();
    window.addEventListener('compare-products:changed', syncIds);
    window.addEventListener('storage', syncIds);
    return () => {
      window.removeEventListener('compare-products:changed', syncIds);
      window.removeEventListener('storage', syncIds);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError(false);
      try {
        const items = await Promise.all(ids.map((id) => fetchProduct(id)));
        if (cancelled) return;
        const availableProducts = items.filter((item): item is CompareProduct => Boolean(item));
        setProducts(availableProducts);
        const availableIds = new Set(availableProducts.map((item) => item.id));
        const cleanedIds = ids.filter((id) => availableIds.has(id));
        if (cleanedIds.length !== ids.length) {
          window.localStorage.setItem(COMPARE_KEY, JSON.stringify(cleanedIds));
          window.dispatchEvent(new Event('compare-products:changed'));
        }
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [ids, reloadKey]);

  const rows = useMemo(() => {
    return products.map((product) => ({
      product,
      primaryVariant: selectPrimaryVariant(product),
    }));
  }, [products]);

  function removeProduct(id: string) {
    const next = readCompareIds().filter((item) => item !== id);
    window.localStorage.setItem(COMPARE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('compare-products:changed'));
  }

  function clearAll() {
    window.localStorage.removeItem(COMPARE_KEY);
    window.dispatchEvent(new Event('compare-products:changed'));
  }

  return (
    <main dir="rtl" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="space-y-5">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Scale aria-hidden="true" className="size-5 text-primary" />
              <h1 className="text-xl font-black sm:text-2xl">مقایسهٔ محصولات</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              تا {COMPARE_LIMIT} محصول را کنار هم ببینید و ویژگی‌هایشان را مقایسه کنید.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/store">افزودن محصول</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={clearAll}
              disabled={ids.length === 0}
            >
              <Trash2 aria-hidden="true" /> پاک‌کردن همه
            </Button>
          </div>
        </header>

        {loadError ? (
          <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
            <AlertCircle aria-hidden="true" className="size-4" />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-foreground">
              <span>دریافت اطلاعات محصولات مقایسه‌شده انجام نشد.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                <RotateCw aria-hidden="true" /> تلاش دوباره
              </Button>
            </AlertDescription>
          </Alert>
        ) : loading ? (
          <div role="status" aria-label="در حال بارگذاری محصولات مقایسه‌شده" className="space-y-4">
            <span className="sr-only">در حال بارگذاری محصولات مقایسه‌شده</span>
            <div className="flex snap-x gap-3 overflow-hidden">
              {Array.from({ length: 3 }, (_, index) => (
                <Card key={index} className="w-[min(76vw,300px)] shrink-0 shadow-none">
                  <CardContent className="space-y-3 p-4">
                    <Skeleton className="aspect-square w-full rounded-lg" />
                    <Skeleton className="h-5 w-4/5" />
                    <Skeleton className="h-5 w-2/5" />
                    <Skeleton className="h-9 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
            <Skeleton className="h-56 w-full rounded-xl" />
          </div>
        ) : rows.length < 2 ? (
          <Alert className="border-primary/20 bg-primary/[0.04] text-foreground">
            <Scale aria-hidden="true" className="size-4 text-primary" />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-foreground">
              <span>برای مقایسه، حداقل دو محصول انتخاب کنید.</span>
              <Button asChild size="sm" variant="outline">
                <Link href="/store">
                  انتخاب محصول <ArrowLeft aria-hidden="true" />
                </Link>
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            <section aria-label="کارت‌های محصولات برای مقایسه" className="flex snap-x snap-proximity gap-3 overflow-x-auto pb-2">
              {rows.map(({ product, primaryVariant }) => (
                <CompareProductCard
                  key={product.id}
                  product={product}
                  primaryVariant={primaryVariant}
                  onRemove={removeProduct}
                />
              ))}
            </section>
            <section aria-label="جدول مقایسه ویژگی‌ها">
              <CompareDetailsTable rows={rows} />
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
