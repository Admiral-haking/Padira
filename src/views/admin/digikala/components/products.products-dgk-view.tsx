import Orderly from '@/components/orderly';
import { RefreshButton } from '@/components/refresh';
import { DgkProductsResponse } from '@/services/digikala/products';
import { Get } from '@/services/http/client';
import {
  Box,
  Alert,
  Button,
  Checkbox,
  Chip,
  Container,
  LinearProgress,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  MenuItem,
  TextField,
  Typography,
  Skeleton,
} from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import Link from 'next/link';
import { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import Variant from './variant';
import { CategoryListItem } from '../../catalog/categories';
import axios from 'axios';
import CompareDgkVariants from './compare-variants';
import BecomeSellerDialog from './become-seller-dialog';
import BulkBecomeSellerDialog, { type BulkProduct } from './bulk-become-seller-dialog';
import { getJsonWithRetry } from './products-helpers';
import { cleanImageUrl } from './variant-helpers';
import ProductPanelPresence from './product-panel-presence';

import type { useProductsDgkController } from './products.products-dgk-controller';

type Model = ReturnType<typeof useProductsDgkController>;

function displayImageUrl(value: unknown) {
  const url = typeof value === 'string' ? cleanImageUrl(value) : '';
  return url || '/placeholder.jpg';
}

type PublicImageQueueItem = {
  productId: number;
  resolve: (value: string | null) => void;
};

const PUBLIC_IMAGE_CONCURRENCY = 3;
const publicImageCache = new Map<number, Promise<string | null>>();
const publicImageQueue: PublicImageQueueItem[] = [];
let activePublicImageRequests = 0;

function drainPublicImageQueue() {
  while (activePublicImageRequests < PUBLIC_IMAGE_CONCURRENCY && publicImageQueue.length > 0) {
    const item = publicImageQueue.shift();
    if (!item) return;
    activePublicImageRequests += 1;
    getJsonWithRetry<{ gallery?: { main?: string[]; all?: string[] } }>(
      `/api/digikala/products/${item.productId}/images`,
      AbortSignal.timeout(15_000),
      1,
    )
      .then((res) => item.resolve(res?.gallery?.main?.[0] || res?.gallery?.all?.[0] || null))
      .catch(() => item.resolve(null))
      .finally(() => {
        activePublicImageRequests -= 1;
        drainPublicImageQueue();
      });
  }
}

function loadPublicImage(productId: number): Promise<string | null> {
  const cached = publicImageCache.get(productId);
  if (cached) return cached;

  const request = new Promise<string | null>((resolve) => {
    publicImageQueue.push({ productId, resolve });
    drainPublicImageQueue();
  });
  publicImageCache.set(productId, request);
  return request;
}

function DgkProductThumb({
  productId,
  imageSrc,
  title,
  preferPublicImage,
}: {
  productId: number;
  imageSrc: unknown;
  title: string;
  preferPublicImage: boolean;
}) {
  const [src, setSrc] = useState(() => displayImageUrl(imageSrc));

  useEffect(() => {
    setSrc(displayImageUrl(imageSrc));
  }, [imageSrc]);

  useEffect(() => {
    if (
      !preferPublicImage ||
      (typeof imageSrc === 'string' && imageSrc.trim()) ||
      !Number.isFinite(productId) ||
      productId <= 0
    )
      return;
    let cancelled = false;
    loadPublicImage(productId).then((publicImage) => {
      if (cancelled) return;
      if (publicImage) setSrc(displayImageUrl(publicImage));
    });
    return () => {
      cancelled = true;
    };
  }, [imageSrc, preferPublicImage, productId]);

  return (
    <Box
      component="img"
      src={src}
      loading="lazy"
      width={56}
      height={56}
      alt={title}
      onError={(event) => {
        event.currentTarget.src = '/placeholder.jpg';
      }}
      sx={{
        borderRadius: 0.8,
        bgcolor: 'common.white',
        border: 1,
        borderColor: 'divider',
        objectFit: 'contain',
        opacity: '1 !important',
        filter: 'none !important',
      }}
    />
  );
}

export function renderProductsDgk(model: Model) {
  const {
    vendorId,
    loading,
    setLoading,
    response,
    setResponse,
    categories,
    setCategories,
    types,
    setTypes,
    page,
    setPage,
    query,
    setQuery,
    moderationStatus,
    setModerationStatus,
    deferredQuery,
    error,
    setError,
    lastUpdatedAt,
    setLastUpdatedAt,
    eligibilityLoading,
    setEligibilityLoading,
    recentlyMatched,
    setRecentlyMatched,
    requestSeqRef,
    selected,
    setSelected,
    bulkOpen,
    setBulkOpen,
    attachEligibility,
    markRecentlyMatched,
    handleLoadProducts,
    handleLoadDependencies,
    handleRefresh,
    displayedItems,
    selectableIds,
    selectedIds,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    bulkProducts,
    isLocalFallback,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      {(loading || eligibilityLoading) && <LinearProgress />}
      {isLocalFallback ? (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          اتصال مستقیم به دیجی‌کالا ناموفق بود؛ فعلاً کالاهای ذخیره‌شده‌ی محلی نمایش داده می‌شوند.
        </Alert>
      ) : null}
      {error ? (
        <Alert
          severity="error"
          sx={{ mb: 1.5 }}
          action={
            <Button
              color="inherit"
              size="small"
              disabled={loading}
              onClick={() => void handleLoadProducts()}
            >
              تلاش دوباره
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}
      {loading && !response ? (
        <Stack spacing={1.25} sx={{ mt: 2 }}>
          {Array.from({ length: 8 }).map((_, index) => (
            <Stack
              key={index}
              direction="row"
              gap={1.5}
              alignItems="center"
              sx={{
                p: 1.25,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
              }}
            >
              <Skeleton variant="rounded" width={64} height={64} />
              <Stack flex={1} spacing={0.75}>
                <Skeleton variant="text" width="55%" />
                <Skeleton variant="text" width="35%" />
              </Stack>
              <Skeleton variant="rounded" width={128} height={32} />
            </Stack>
          ))}
        </Stack>
      ) : null}

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        gap={1.5}
        alignItems={{ xs: 'stretch', md: 'center' }}
        sx={{ mb: 1.5 }}
      >
        <TextField
          value={query}
          onChange={(event) => {
            setPage(1);
            setQuery(event.target.value);
          }}
          fullWidth
          size="small"
          placeholder="جست‌وجو در کالاهای این صفحه: کد کالا، عنوان، برند..."
        />
        <TextField
          select
          size="small"
          label="وضعیت بازبینی"
          value={moderationStatus}
          onChange={(event) => {
            setPage(1);
            setModerationStatus(event.target.value);
          }}
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="approved">تأییدشده</MenuItem>
          <MenuItem value="in_review">در حال بررسی</MenuItem>
          <MenuItem value="draft">پیش‌نویس</MenuItem>
          <MenuItem value="removed">حذف‌شده</MenuItem>
          <MenuItem value="">همه وضعیت‌ها</MenuItem>
        </TextField>
        <Stack direction="row" alignItems="center" gap={1}>
          {selectedIds.length > 0 && (
            <Button
              variant="contained"
              size="small"
              startIcon={<StorefrontRoundedIcon fontSize="small" />}
              onClick={() => setBulkOpen(true)}
            >
              انتقال {selectedIds.length.toLocaleString('fa-IR')} محصول
            </Button>
          )}
          <RefreshButton onClick={() => void handleRefresh()} />
          {lastUpdatedAt && (
            <Typography variant="caption" color="text.secondary">
              به‌روزرسانی:{' '}
              {new Intl.DateTimeFormat('fa-IR', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }).format(new Date(lastUpdatedAt))}
            </Typography>
          )}
        </Stack>
      </Stack>

      <TableContainer
        sx={{
          width: '100%',
          overflowX: 'auto',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          display: loading && !response ? 'none' : 'block',
        }}
      >
        <Table
          sx={{
            minWidth: 980,
            width: '100%',
            tableLayout: 'fixed',
            '& th, & td': {
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
              verticalAlign: 'top',
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell width={48} padding="checkbox">
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={!allSelected && someSelected}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
              </TableCell>
              <TableCell width={48}>#</TableCell>
              <TableCell width="38%">کالا</TableCell>
              <TableCell width="22%">وضعیت افزودن</TableCell>
              <TableCell width="18%">واریانت‌ها</TableCell>
              <TableCell width={150} align="right">
                عملیات
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {displayedItems.map((item, i) => {
              const productId = Number(item.product_id);
              const isRecentlyMatched =
                Number.isFinite(productId) && (recentlyMatched[productId] ?? 0) > Date.now();
              const hasVariantCount = Number(item.variants_count ?? 0) > 0;
              const eligibility = item.importEligibility;
              const totalVariants = Number(eligibility?.totalVariants ?? item.variants_count ?? 0);
              const activeCount = Number(eligibility?.activeVariantCount ?? 0);
              const activeInStockCount = Number(eligibility?.activeInStockVariantCount ?? 0);
              const inactiveCount = Number(eligibility?.inactiveVariantCount ?? 0);
              const zeroStockCount = Number(eligibility?.zeroStockVariantCount ?? 0);
              const canOpenImport = hasVariantCount || totalVariants > 0;
              const importBlocked = !canOpenImport;

              return (
                <TableRow key={item.product_id} selected={Boolean(selected[productId])}>
                  <TableCell padding="checkbox">
                    {Number.isFinite(productId) && productId > 0 && (
                      <Checkbox
                        size="small"
                        checked={Boolean(selected[productId])}
                        onChange={(e) =>
                          toggleOne(
                            productId,
                            String(item.title ?? `کالا ${productId}`),
                            e.target.checked,
                          )
                        }
                      />
                    )}
                  </TableCell>
                  <TableCell>{i + 1 + (page - 1) * 50}</TableCell>
                  <TableCell>
                    <Stack direction="row" alignItems="center" gap={1}>
                      <DgkProductThumb
                        productId={productId}
                        imageSrc={item.image_src}
                        title={item.title}
                        preferPublicImage={!item.isMatch}
                      />
                      <Stack spacing={0.25}>
                        <Typography
                          variant="body2"
                          color="text.primary"
                          component={Link}
                          target="_blank"
                          href={item.product_url}
                        >
                          {item.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          کد دیجی‌کالا: {item.product_id}
                        </Typography>
                        {item.matchedProduct && (
                          <Typography variant="caption" color="text.secondary">
                            سایت: {item.matchedProduct.title} ({item.matchedProduct.slug})
                          </Typography>
                        )}
                        <ProductPanelPresence productId={productId} sourceVendorId={vendorId} />
                      </Stack>
                    </Stack>
                  </TableCell>

                  <TableCell>
                    <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                      <Chip
                        color={canOpenImport ? 'info' : 'error'}
                        variant={canOpenImport ? 'outlined' : 'filled'}
                        label={canOpenImport ? 'قابل ورود/بررسی' : 'واریانت ندارد'}
                      />
                      {canOpenImport ? (
                        <>
                          {eligibility ? (
                            <>
                              <Chip
                                color={activeInStockCount > 0 ? 'success' : 'warning'}
                                variant="outlined"
                                label={`موجود: ${activeInStockCount.toLocaleString('fa-IR')}`}
                              />
                              <Chip
                                color={inactiveCount > 0 ? 'warning' : 'default'}
                                variant="outlined"
                                label={`غیرفعال: ${inactiveCount.toLocaleString('fa-IR')}`}
                              />
                              <Chip
                                color={zeroStockCount > 0 ? 'error' : 'default'}
                                variant="outlined"
                                label={`ناموجود: ${zeroStockCount.toLocaleString('fa-IR')}`}
                              />
                            </>
                          ) : (
                            <Chip size="small" variant="outlined" label="در حال بررسی واریانت‌ها" />
                          )}
                          {eligibility?.reason ? (
                            <Chip color="warning" variant="filled" label={eligibility.reason} />
                          ) : null}
                        </>
                      ) : null}
                    </Stack>
                  </TableCell>

                  <TableCell>
                    <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                      <Chip
                        color={item.active ? 'success' : 'error'}
                        label={item.active ? 'فعال' : 'غیرفعال'}
                      />
                      <Chip
                        color={item.variants_count ? 'default' : 'error'}
                        label={`واریانت: ${totalVariants || item.variants_count}`}
                      />
                      <Chip
                        color={item.isMatch ? 'success' : 'warning'}
                        variant={item.isMatch ? 'filled' : 'outlined'}
                        label={item.isMatch ? 'در سایت' : 'ثبت نشده'}
                      />
                      {isRecentlyMatched && <Chip color="info" size="small" label="الان سینک شد" />}
                    </Stack>
                  </TableCell>
                  <TableCell align="right">
                    <Stack alignItems="flex-end" gap={0.75}>
                      {!item.isMatch ? (
                        <Orderly
                          buttonProps={{
                            children: 'وارد کردن',
                            variant: 'contained',
                            disabled: importBlocked,
                          }}
                          title={`جزئیات ${item.title}`}
                          hideFinish
                          mountChildrenOnOpen
                        >
                          <Variant
                            product_id={item.product_id}
                            vendorId={vendorId}
                            product={JSON.stringify(item)}
                            categories={categories}
                            types={types}
                          />
                        </Orderly>
                      ) : (
                        <CompareDgkVariants
                          vendorId={vendorId}
                          productId={item.product_id}
                          product={JSON.stringify(item)}
                          productTitle={item.title}
                          categories={categories}
                          types={types}
                          onImported={() => handleLoadProducts()}
                        />
                      )}
                      <BecomeSellerDialog
                        productId={item.product_id}
                        productTitle={item.title}
                        sourceVendorId={vendorId}
                      />
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
            {!displayedItems.length && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Stack alignItems="center" spacing={1} sx={{ py: 4 }}>
                    <Typography variant="subtitle2" color="text.primary">
                      نتیجه‌ای برای نمایش پیدا نشد.
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عبارت جست‌وجو را ساده‌تر کنید یا با دکمه به‌روزرسانی دوباره از دیجی‌کالا
                      بخوانید.
                    </Typography>
                    <Button
                      variant="outlined"
                      disabled={loading}
                      onClick={() => void handleLoadProducts()}
                    >
                      تلاش دوباره
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems="center"
        justifyContent="space-between"
        gap={1.5}
        sx={{ mt: 2 }}
      >
        <Typography variant="caption" color="text.secondary">
          جست‌وجوی این تب از API دیجی‌کالا انجام می‌شود و بین همه کالاهای فروشنده می‌گردد.
        </Typography>
        <Pagination
          page={page}
          count={Math.max(1, Number(response?.data.pager.total_pages ?? 1))}
          siblingCount={1}
          boundaryCount={1}
          onChange={(_, n) => {
            setPage(n);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </Stack>

      <BulkBecomeSellerDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        products={bulkProducts}
        sourceVendorId={vendorId}
      />
    </Container>
  );
}
