'use client';

import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import ProductCard, { type ProductCardProps } from '@/components/product';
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
    <Container maxWidth="lg" sx={{ py: { xs: 1.5, md: 2.5 } }}>
      <Stack spacing={1.5}>
        <Box>
          <Typography component="h1" sx={{ fontSize: { xs: 19, md: 22 }, fontWeight: 750 }}>
            علاقه‌مندی‌ها
          </Typography>
          <Typography color="text.secondary" sx={{ fontSize: 13 }}>
            کالاهایی که برای بعد نگه داشته‌اید، اینجا یکجا در دسترس هستند.
          </Typography>
        </Box>

        {status !== 'authenticated' ? (
          <Alert
            icon={<FavoriteBorderRoundedIcon />}
            severity="info"
            action={
              <Button
                color="inherit"
                size="small"
                startIcon={<LoginRoundedIcon />}
                onClick={() => openLogin()}
              >
                ورود
              </Button>
            }
          >
            اگر وارد حساب کاربری شوید، علاقه‌مندی‌ها بین دستگاه‌ها همگام می‌شوند.
          </Alert>
        ) : null}

        {loadError ? (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                تلاش دوباره
              </Button>
            }
          >
            دریافت علاقه‌مندی‌ها انجام نشد. اتصال اینترنت را بررسی کنید.
          </Alert>
        ) : loading ? (
          <Stack alignItems="center" justifyContent="center" sx={{ minHeight: 160 }}>
            <CircularProgress />
          </Stack>
        ) : products.length === 0 ? (
          <Box
            sx={{
              p: { xs: 2, md: 3 },
              borderRadius: 1.5,
              border: '1px dashed',
              borderColor: 'divider',
              textAlign: 'center',
            }}
          >
            <Typography variant="h6" fontWeight={800} gutterBottom>
              هنوز کالایی در علاقه‌مندی‌ها ندارید
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              از روی کارت هر محصول روی آیکن قلب بزنید تا اینجا ذخیره شود.
            </Typography>
            <Button component={Link} href="/store" variant="contained">
              رفتن به فروشگاه
            </Button>
          </Box>
        ) : (
          <Grid container spacing={{ xs: 0.75, sm: 1, md: 1.25 }}>
            {products.map((product, index) => (
              <Grid key={product.id} size={{ xs: 6, sm: 4, md: 3 }}>
                <ProductCard {...product} priorityImage={index < 2} />
              </Grid>
            ))}
          </Grid>
        )}
      </Stack>
    </Container>
  );
}
