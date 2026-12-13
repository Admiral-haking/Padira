'use client';

import { AlertCircle, Heart, LogIn, RotateCw } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import ProductCard, { type ProductCardProps } from '@/components/product';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth, useLoginDialog } from '@/auth';
import { useWishlist } from '@/hooks/useWishlist';
import { axiosRequest, safeJson } from '@/utils/axios-request';

export default function WishlistView() {
  const { status } = useAuth();
  const { openLogin } = useLoginDialog();
  const { ids } = useWishlist();
  const [products, setProducts] = useState<ProductCardProps[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setLoadError(false);
      try {
        if (status === 'authenticated') {
          const response = await axiosRequest('/api/me/wishlist/products', {
            credentials: 'include',
          });
          if (!response.ok) throw new Error('wishlist_load_failed');
          const data = await safeJson<{ products?: ProductCardProps[] }>(response);
          if (active) {
            setProducts(Array.isArray(data.products) ? data.products : []);
          }
          return;
        }

        if (ids.length === 0) {
          if (active) setProducts([]);
          return;
        }

        const requests = await Promise.all(
          ids.map(async (id) => {
            const response = await axiosRequest(`/api/catalog/products/${id}`, {
              cache: 'no-store',
            });
            if (!response.ok) throw new Error('wishlist_product_load_failed');
            const data = await safeJson<{ product?: any }>(response);
            const product = data.product;
            if (!product) return null;
            const variant = Array.isArray(product.variants)
              ? (product.variants.find((item: any) => (item?.inventoryQuantity ?? 0) > 0) ??
                product.variants[0])
              : null;
            return {
              id: product.id,
              slug: product.slug,
              title: product.title,
              finalPrice: variant?.finalPrice ?? 0,
              originalPrice: variant?.unitPrice ?? undefined,
              discountPercent: variant?.discountPercent ?? undefined,
              inStock: (variant?.inventoryQuantity ?? 0) > 0,
              stockCount: variant?.inventoryQuantity ?? 0,
              imageUrl: variant?.mediaThumbId ? `/api/media/${variant.mediaThumbId}` : undefined,
              colors: [],
              sizes: [],
            } satisfies ProductCardProps;
          }),
        );
        if (active) {
          setProducts(
            requests.filter(
              (item): item is NonNullable<typeof item> => item !== null,
            ) as ProductCardProps[],
          );
        }
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [ids, reloadKey, status]);

  return (
    <main dir="rtl" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-9">
      <div className="space-y-5">
        <header className="space-y-1">
          <div className="flex items-center gap-2">
            <Heart aria-hidden="true" className="size-5 text-primary" />
            <h1 className="text-xl font-black sm:text-2xl">علاقه‌مندی‌های شما</h1>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            لوازم قنادی موردعلاقه‌تان را برای خرید بعدی اینجا نگه دارید.
          </p>
        </header>

        {status !== 'authenticated' ? (
          <Alert className="border-primary/20 bg-primary/[0.04] text-foreground">
            <Heart aria-hidden="true" className="size-4 text-primary" />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-foreground">
              <span>با ورود به حساب کاربری، علاقه‌مندی‌هایتان بین دستگاه‌ها همگام می‌شوند.</span>
              <Button type="button" size="sm" variant="outline" onClick={() => openLogin()}>
                <LogIn aria-hidden="true" /> ورود
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {loadError ? (
          <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
            <AlertCircle aria-hidden="true" className="size-4" />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-foreground">
              <span>دریافت علاقه‌مندی‌ها انجام نشد. اتصال اینترنت را بررسی کنید.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                <RotateCw aria-hidden="true" /> تلاش دوباره
              </Button>
            </AlertDescription>
          </Alert>
        ) : loading ? (
          <div role="status" aria-label="در حال بارگذاری علاقه‌مندی‌ها">
            <span className="sr-only">در حال بارگذاری علاقه‌مندی‌ها</span>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Card key={index} className="overflow-hidden shadow-none">
                  <CardContent className="space-y-3 p-3">
                    <Skeleton className="aspect-square w-full rounded-lg" />
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-4 w-2/5" />
                    <Skeleton className="h-9 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ) : products.length === 0 ? (
          <Card className="border-dashed shadow-none">
            <CardContent className="flex flex-col items-center px-6 py-10 text-center">
              <div className="mb-4 grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                <Heart aria-hidden="true" className="size-6" />
              </div>
              <h2 className="text-lg font-bold">هنوز محصولی را ذخیره نکرده‌اید</h2>
              <p className="mt-2 mb-5 max-w-md text-sm leading-6 text-muted-foreground">
                روی نشان قلب در کارت هر محصول بزنید تا لوازم قنادی دلخواهتان اینجا بماند.
              </p>
              <Button asChild>
                <Link href="/store">رفتن به فروشگاه</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <section aria-label="محصولات مورد علاقه" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((product, index) => (
              <ProductCard key={product.id} {...product} priorityImage={index < 2} />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
