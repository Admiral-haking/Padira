'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  TableContainer,
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { EditRounded, FilterAltRounded, ImageNotSupportedRounded } from '@mui/icons-material';
import {
  VariantCatalogItem,
  VariantCatalogResponse,
  numberFormatter,
  attributeText,
} from './wms-variant-catalog';

import type { useWmsVariantCatalogController } from './wms-variant-catalog.wms-variant-catalog-controller';

type Model = ReturnType<typeof useWmsVariantCatalogController>;

export function renderWmsVariantCatalog(model: Model) {
  const {
    data,
    setData,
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
    setLoading,
    error,
    setError,
    url,
    loadVariants,
  } = model;
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <FilterAltRounded color="primary" />
          <Box>
            <Typography variant="h6" fontWeight={900}>
              لیست کامل واریانت‌ها
            </Typography>
            <Typography color="text.secondary" variant="body2">
              جستجو، فیلتر پیشرفته، تصویر باکیفیت و دسترسی سریع به ویرایش
            </Typography>
          </Box>
        </Stack>

        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              label="جستجوی نام، برند، SKU، بارکد یا رنگ"
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              select
              label="وضعیت"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              fullWidth
            >
              <MenuItem value="all">همه</MenuItem>
              <MenuItem value="active">فعال</MenuItem>
              <MenuItem value="inactive">غیرفعال</MenuItem>
              <MenuItem value="draft">پیش‌نویس</MenuItem>
              <MenuItem value="archived">آرشیو</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              select
              label="موجودی"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              fullWidth
            >
              <MenuItem value="all">همه</MenuItem>
              <MenuItem value="in_stock">دارای موجودی</MenuItem>
              <MenuItem value="low_stock">کمبود موجودی</MenuItem>
              <MenuItem value="out_of_stock">ناموجود</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              select
              label="تصویر"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              fullWidth
            >
              <MenuItem value="all">همه</MenuItem>
              <MenuItem value="with_image">دارای تصویر</MenuItem>
              <MenuItem value="missing_image">بدون تصویر</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              select
              label="مرتب‌سازی"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              fullWidth
            >
              <MenuItem value="updated_desc">جدیدترین تغییر</MenuItem>
              <MenuItem value="stock_asc">موجودی کم به زیاد</MenuItem>
              <MenuItem value="stock_desc">موجودی زیاد به کم</MenuItem>
              <MenuItem value="price_asc">قیمت کم به زیاد</MenuItem>
              <MenuItem value="price_desc">قیمت زیاد به کم</MenuItem>
            </TextField>
          </Grid>
        </Grid>

        <Grid container spacing={1.5}>
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Chip
              label={`کل واریانت‌ها: ${numberFormatter.format(data?.stats.totalVariants ?? 0)}`}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Chip
              color="success"
              label={`موجودی کل: ${numberFormatter.format(data?.stats.totalStock ?? 0)}`}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Chip
              color="warning"
              label={`کمبود: ${numberFormatter.format(data?.stats.lowStock ?? 0)}`}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Chip
              color="error"
              label={`ناموجود: ${numberFormatter.format(data?.stats.outOfStock ?? 0)}`}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Chip label={`بدون تصویر: ${numberFormatter.format(data?.stats.missingImages ?? 0)}`} />
          </Grid>
        </Grid>
      </Stack>

      {loading && <LinearProgress />}
      {error && (
        <Box sx={{ px: 2, pb: 2 }}>
          <Alert severity="error">{error}</Alert>
        </Box>
      )}

      <Box sx={{ overflowX: 'auto' }}>
        <TableContainer>
          <Table sx={{ minWidth: 1280 }}>
            <TableHead>
              <TableRow>
                <TableCell>تصویر</TableCell>
                <TableCell>کالا و مشخصات</TableCell>
                <TableCell>SKU / بارکد</TableCell>
                <TableCell>قیمت</TableCell>
                <TableCell>موجودی</TableCell>
                <TableCell>وضعیت</TableCell>
                <TableCell>عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(data?.items ?? []).map((item) => {
                const imageId = item.image?.originalId || item.image?.id || item.mediaIds?.[0];
                return (
                  <TableRow key={item.variantId} hover>
                    <TableCell>
                      {imageId ? (
                        <Box
                          sx={{
                            width: 92,
                            height: 92,
                            position: 'relative',
                            borderRadius: 1,
                            overflow: 'hidden',
                          }}
                        >
                          <Image
                            src={`/api/media/${imageId}`}
                            alt={item.title}
                            fill
                            sizes="92px"
                            style={{ objectFit: 'cover' }}
                          />
                        </Box>
                      ) : (
                        <Stack
                          alignItems="center"
                          justifyContent="center"
                          sx={{ width: 92, height: 92, bgcolor: 'action.hover', borderRadius: 1 }}
                        >
                          <ImageNotSupportedRounded color="disabled" />
                        </Stack>
                      )}
                    </TableCell>
                    <TableCell>
                      <Stack spacing={0.75}>
                        <Typography fontWeight={900}>{item.title}</Typography>
                        <Typography color="text.secondary" variant="body2">
                          {attributeText(item)}
                        </Typography>
                        <Stack direction="row" spacing={1} flexWrap="wrap">
                          {item.brand && <Chip label={item.brand} size="small" />}
                          {item.colorName && <Chip label={item.colorName} size="small" />}
                          {item.lowStock && (
                            <Chip color="warning" label="کمبود موجودی" size="small" />
                          )}
                        </Stack>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography>{item.sku || '-'}</Typography>
                      <Typography color="text.secondary" variant="body2">
                        {item.barcode || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {numberFormatter.format(item.price?.amount ?? 0)}
                      {item.offer?.amount ? (
                        <Typography color="success.main" variant="body2">
                          تخفیف: {numberFormatter.format(item.offer.amount)}
                        </Typography>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Typography fontWeight={900}>
                        {numberFormatter.format(item.inventory?.quantity ?? 0)}
                      </Typography>
                      <Typography color="text.secondary" variant="body2">
                        حد هشدار: {numberFormatter.format(item.inventory?.lowStockThreshold ?? 0)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack spacing={0.75}>
                        <Chip
                          color={
                            item.active && item.productStatus === 'active' ? 'success' : 'default'
                          }
                          label={item.active ? 'فعال' : 'غیرفعال'}
                          size="small"
                        />
                        <Chip label={item.productStatus} size="small" variant="outlined" />
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack spacing={1}>
                        <Button
                          component={Link}
                          href={item.editUrl}
                          startIcon={<EditRounded />}
                          variant="contained"
                        >
                          ویرایش
                        </Button>
                        <Button
                          component={Link}
                          href={item.productUrl}
                          target="_blank"
                          variant="outlined"
                        >
                          صفحه محصول
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Stack direction="row" spacing={1} justifyContent="space-between" sx={{ p: 2 }}>
        <Button
          disabled={page <= 1 || loading}
          onClick={() => setPage((value) => Math.max(value - 1, 1))}
        >
          قبلی
        </Button>
        <Typography color="text.secondary">
          صفحه {numberFormatter.format(page)} از{' '}
          {numberFormatter.format(Math.max(Math.ceil((data?.total ?? 0) / 24), 1))}
        </Typography>
        <Button
          disabled={loading || page >= Math.ceil((data?.total ?? 0) / 24)}
          onClick={() => setPage((value) => value + 1)}
        >
          بعدی
        </Button>
      </Stack>
    </Paper>
  );
}
