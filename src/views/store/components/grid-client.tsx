'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Grid, Stack, Typography } from '@mui/material';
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
    if (loading || !canAutoLoadMore) {
      return;
    }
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
      if (!response.ok) {
        throw new Error('خطا در بارگذاری محصولات');
      }
      const payload = (await response.json()) as { products?: ProductCardProps[]; page?: number };
      const nextProducts = Array.isArray(payload.products) ? payload.products : [];
      if (nextProducts.length > 0) {
        setProducts((prev) => [...prev, ...nextProducts]);
      }
      setCurrentPage(payload.page ?? nextPage);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در برقراری ارتباط';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [loading, canAutoLoadMore, currentPage, initialQueryString]);

  useEffect(() => {
    if (!canAutoLoadMore) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry?.isIntersecting) {
          fetchNextPage();
        }
      },
      { rootMargin: '220px 0px' },
    );

    const target = sentinelRef.current;
    if (target) {
      observer.observe(target);
    }

    return () => {
      observer.disconnect();
    };
  }, [canAutoLoadMore, fetchNextPage, products.length]);

  const showPagination = totalPages > 1;

  return (
    <Stack spacing={{ xs: 1.5, md: 2 }}>
      <Grid container spacing={{ xs: 0.75, sm: 1, md: 1.25 }} alignItems="stretch">
        {products.map((product) => (
          <Grid
            key={product.id}
            size={{
              xs: 6,
              sm: 4,
              md: 3,
            }}
          >
            <Box
              data-store-animate="product-card"
              sx={{
                height: '100%',
                contentVisibility: 'auto',
                containIntrinsicSize: '360px',
              }}
            >
              <ProductCard {...product} layoutVariant="default" />
            </Box>
          </Grid>
        ))}
      </Grid>

      {canAutoLoadMore && (
        <Box
          ref={sentinelRef}
          sx={{
            minHeight: 40,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {loading && <CircularProgress size={16} />}
          {!loading && error && (
            <Stack spacing={1} alignItems="center">
              <Typography variant="body2" color="error">
                {error}
              </Typography>
              <Button size="small" variant="outlined" onClick={fetchNextPage}>
                تلاش مجدد
              </Button>
            </Stack>
          )}
        </Box>
      )}

      {showPagination && (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <AppPagination page={Math.min(currentPage, totalPages)} pages={totalPages} />
        </Box>
      )}
    </Stack>
  );
}
