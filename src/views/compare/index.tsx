'use client';

import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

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
    <Card
      variant="outlined"
      sx={{ flex: { xs: '0 0 min(76vw, 300px)', md: '1 1 0' }, minWidth: 0 }}
    >
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="start" gap={1}>
          <Chip
            size="small"
            color={product.hasInventory ? 'success' : 'default'}
            label={product.hasInventory ? 'موجود' : 'ناموجود'}
          />
          <Button
            size="small"
            color="inherit"
            onClick={() => onRemove(product.id)}
            startIcon={<DeleteOutlineRoundedIcon />}
          >
            حذف
          </Button>
        </Stack>
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            maxWidth: 220,
            aspectRatio: '1 / 1',
            borderRadius: 1,
            overflow: 'hidden',
            bgcolor: 'grey.100',
            mx: 'auto',
          }}
        >
          <Image
            src={productImage(product)}
            alt={product.title}
            fill
            sizes="220px"
            style={{ objectFit: 'contain', padding: 6 }}
          />
        </Box>
        <Typography
          component={Link}
          href={`/product/${product.slug}`}
          sx={{ textDecoration: 'none', color: 'text.primary', fontWeight: 800 }}
        >
          {product.title}
        </Typography>
        {product.brand ? (
          <Typography color="text.secondary">برند: {product.brand}</Typography>
        ) : null}
        <Typography variant="h6" fontWeight={900}>
          {primaryVariant ? `${formatPrice(primaryVariant.finalPrice)} تومان` : 'بدون قیمت'}
        </Typography>
        {primaryVariant?.originalPrice &&
        primaryVariant.originalPrice > primaryVariant.finalPrice ? (
          <Typography color="text.secondary" sx={{ textDecoration: 'line-through' }}>
            {formatPrice(primaryVariant.originalPrice)} تومان
          </Typography>
        ) : null}
        <Button component={Link} href={`/product/${product.slug}`} variant="contained">
          مشاهده صفحه کالا
        </Button>
      </CardContent>
    </Card>
  );
}

function CompareDetailsTable({ rows }: { rows: CompareRow[] }) {
  return (
    <Card variant="outlined">
      <CardContent sx={{ p: 0, overflowX: 'auto' }}>
        <Table sx={{ minWidth: 760 }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 900, whiteSpace: 'nowrap' }}>ویژگی</TableCell>
              {rows.map(({ product }) => (
                <TableCell key={product.id} sx={{ fontWeight: 900, minWidth: 220 }}>
                  {product.title}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>برند</TableCell>
              {rows.map(({ product }) => (
                <TableCell key={product.id}>{product.brand || '—'}</TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell>دسته‌بندی</TableCell>
              {rows.map(({ product }) => (
                <TableCell key={product.id}>
                  {product.categories?.map((category) => category.name).join(' / ') || '—'}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell>وضعیت موجودی</TableCell>
              {rows.map(({ primaryVariant, product }) => (
                <TableCell key={product.id}>
                  {primaryVariant
                    ? primaryVariant.inventoryQuantity > 0
                      ? `${primaryVariant.inventoryQuantity} عدد`
                      : 'ناموجود'
                    : 'بدون تنوع'}
                </TableCell>
              ))}
            </TableRow>
            {[
              [
                'قیمت فعلی',
                (row: CompareRow) =>
                  row.primaryVariant ? `${formatPrice(row.primaryVariant.finalPrice)} تومان` : '—',
              ],
              ['ویژگی‌های اصلی', (row: CompareRow) => row.primaryVariant?.attributesSummary || '—'],
            ].map(([label, getter]) => (
              <TableRow key={String(label)}>
                <TableCell>{String(label)}</TableCell>
                {rows.map((row) => (
                  <TableCell key={row.product.id}>
                    {(getter as (row: CompareRow) => ReactNode)(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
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
    <Container maxWidth="xl" sx={{ py: { xs: 3, md: 5 } }}>
      <Stack spacing={3}>
        <Stack direction={{ xs: 'column', md: 'row' }} gap={2} justifyContent="space-between">
          <Box>
            <Typography component="h1" variant="h4" fontWeight={900} gutterBottom>
              مقایسه کالاها
            </Typography>
            <Typography color="text.secondary">
              تا {COMPARE_LIMIT} کالا را کنار هم ببینید و سریع‌تر تصمیم بگیرید.
            </Typography>
          </Box>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button component={Link} href="/store" variant="outlined">
              افزودن کالا
            </Button>
            <Button
              color="inherit"
              variant="outlined"
              onClick={clearAll}
              disabled={ids.length === 0}
            >
              پاک‌کردن همه
            </Button>
          </Stack>
        </Stack>

        {loadError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" onClick={() => setReloadKey((value) => value + 1)}>
                تلاش دوباره
              </Button>
            }
          >
            دریافت اطلاعات کالاهای مقایسه‌شده انجام نشد.
          </Alert>
        ) : loading ? (
          <Stack alignItems="center" justifyContent="center" sx={{ minHeight: 260 }}>
            <CircularProgress />
          </Stack>
        ) : rows.length < 2 ? (
          <Alert
            severity="info"
            action={
              <Button component={Link} href="/store" color="inherit">
                انتخاب کالا
              </Button>
            }
          >
            برای مقایسه حداقل دو کالا انتخاب کنید.
          </Alert>
        ) : (
          <Stack spacing={2}>
            <Stack
              direction="row"
              gap={1.5}
              sx={{
                overflowX: 'auto',
                scrollSnapType: 'x proximity',
                pb: 1,
                '& > *': { scrollSnapAlign: 'start' },
              }}
            >
              {rows.map(({ product, primaryVariant }) => (
                <CompareProductCard
                  key={product.id}
                  product={product}
                  primaryVariant={primaryVariant}
                  onRemove={removeProduct}
                />
              ))}
            </Stack>

            <CompareDetailsTable rows={rows} />
          </Stack>
        )}
      </Stack>
    </Container>
  );
}
