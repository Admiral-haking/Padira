'use client';

import { axiosRequest } from '@/utils/axios-request';
import { LoaderCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import ProductCard, { type ProductCardProps } from '@/components/product';
import AppPagination from '@/components/search/pagination';

const MAX_SCROLL_PAGE = 10;

type StoreProductGridClientProps = {
  initialProducts: ProductCardProps[];
  initialPage: number;
  totalPages: number;
  initialQueryString: string;
};

export default function StoreProductGridClient({
  initialProducts,
  initialPage,
  totalPages,
  initialQueryString,
}: StoreProductGridClientProps) {
  const [products, setProducts] = useState(initialProducts);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const maxScrollPage = Math.min(totalPages, MAX_SCROLL_PAGE);
  const canAutoLoadMore = currentPage < maxScrollPage;

  useEffect(() => {
    setProducts(initialProducts);
    setCurrentPage(initialPage);
    setError(null);
  }, [initialProducts, initialPage, initialQueryString]);

  const fetchNextPage = useCallback(async () => {
    if (loading || !canAutoLoadMore) return;
    const nextPage = currentPage + 1;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams(initialQueryString);
      params.set('page', nextPage.toString());
      const response = await axiosRequest(`/api/store/products?${params.toString()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('خطا در بارگذاری محصولات');
      const payload = (await response.json()) as { products?: ProductCardProps[]; page?: number };
      const nextProducts = Array.isArray(payload.products) ? payload.products : [];
      if (nextProducts.length > 0) setProducts((prev) => [...prev, ...nextProducts]);
      setCurrentPage(payload.page ?? nextPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در برقراری ارتباط');
    } finally {
      setLoading(false);
    }
  }, [loading, canAutoLoadMore, currentPage, initialQueryString]);

  useEffect(() => {
    if (!canAutoLoadMore) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) fetchNextPage();
      },
      { rootMargin: '220px 0px' },
    );
    const target = sentinelRef.current;
    if (target) observer.observe(target);
    return () => observer.disconnect();
  }, [canAutoLoadMore, fetchNextPage, products.length]);

  const showPagination = totalPages > 1;

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="grid grid-cols-2 items-stretch gap-1.5 sm:gap-2 md:grid-cols-4 md:gap-2.5">
        {products.map((product) => (
          <div
            key={product.id}
            data-store-animate="product-card"
            className="h-full [content-visibility:auto]"
            style={{ containIntrinsicSize: '360px' }}
          >
            <ProductCard {...product} layoutVariant="default" />
          </div>
        ))}
      </div>

      {canAutoLoadMore ? (
        <div ref={sentinelRef} className="flex min-h-10 items-center justify-center">
          {loading ? (
            <LoaderCircle
              className="size-4 animate-spin text-muted-foreground"
              aria-label="در حال بارگذاری محصولات"
            />
          ) : null}
          {!loading && error ? (
            <div className="flex flex-col items-center gap-2">
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
              <Button type="button" size="sm" variant="outline" onClick={fetchNextPage}>
                تلاش دوباره
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {showPagination ? (
        <div className="flex justify-center">
          <AppPagination page={Math.min(currentPage, totalPages)} pages={totalPages} />
        </div>
      ) : null}
    </div>
  );
}
