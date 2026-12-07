import { RefreshButton } from '@/components/refresh';
import { dgkColorName, dgkSizeName } from './variant-helpers';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import axios from 'axios';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DGK_SYSTEM_PROMPT } from '../constants/system-prompt';
import { DGK_USER_PROMPT_TEMPLATE } from '../constants/user-prompt-template';
import {
  fetchProductImages,
  downloadAndUploadImagesParallel,
  downloadAndUploadImage,
  analyzeImageWithAI,
} from '@/services/digikala/dgk-image-utils';
import DgkStockPatchControl from './stock-patch-control';
import type { CompareResponse, IPrefix, Props } from './compare-variants-types';
import {
  UNIT_OPTIONS,
  LARGE_VARIANT_COUNT,
  AI_PROMPT_VARIANT_LIMIT,
  IMAGE_UPLOAD_CONCURRENCY,
  cleanImageUrl,
  normalizeGeneratedVariants,
  uploadImagesByUrl,
  RESERVED_CODES_CMP_PREFIX,
} from './compare-variants-helpers';

import type { useCompareDgkVariantsController } from './compare-variants.compare-dgk-variants-controller';

type Model = ReturnType<typeof useCompareDgkVariantsController>;

export function renderCompareDgkVariants(model: Model) {
  const {
    vendorId,
    productId,
    product,
    productTitle,
    categories,
    types,
    onImported,
    open,
    setOpen,
    loading,
    setLoading,
    importing,
    setImporting,
    response,
    setResponse,
    prefixes,
    setPrefixes,
    reservingCodes,
    setReservingCodes,
    missingVariants,
    hasMissingSupplierCode,
    handleLoadCompare,
    handleReserveMissingCodes,
    handleImportMissing,
  } = model;
  return (
    <>
      <Button variant="contained" color="warning" onClick={() => setOpen(true)}>
        مقایسه
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="xl"
        fullWidth
        PaperProps={{ sx: { width: 'min(96vw, 1600px)' } }}
      >
        <DialogTitle>
          <Stack direction="row" alignItems="center" gap={2}>
            <Typography variant="h6">مقایسه واریانت ها</Typography>
            <Typography variant="body2" color="text.secondary">
              {productTitle}
            </Typography>
            <Box flex="1 1 auto" />
            <RefreshButton onClick={handleLoadCompare} />
            <IconButton
              onClick={() => setOpen(false)}
              aria-label="بستن"
              sx={{ width: 44, height: 44 }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width={24} height={24} viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="m6.4 19-1.4-1.4 5.6-5.6-5.6-5.6 1.4-1.4 5.6 5.6 5.6-5.6 1.4 1.4-5.6 5.6 5.6 5.6-1.4 1.4-5.6-5.6z"
                />
              </svg>
            </IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent>
          {(loading || importing) && <LinearProgress />}
          <Stack gap={2} sx={{ py: 2 }}>
            <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
              <Chip label={`واریانت های دیجی کالا: ${response?.variants.length || 0}`} />
              <Chip
                color={missingVariants.length ? 'warning' : 'success'}
                label={`جدید در دیجی کالا: ${missingVariants.length}`}
              />
              <Chip label={`واریانت های دیتابیس: ${response?.product?.variantCount || 0}`} />
              {hasMissingSupplierCode && (
                <Chip color="error" label="بعضی واریانت‌های جدید کد فروشنده ندارند" />
              )}
              {hasMissingSupplierCode &&
                prefixes.map((prefix) => (
                  <Button
                    key={prefix.prefix}
                    size="small"
                    variant="outlined"
                    disabled={reservingCodes || loading || importing}
                    onClick={() => handleReserveMissingCodes(prefix.prefix)}
                  >
                    رزرو کد {prefix.name}
                  </Button>
                ))}
              <Box flex="1 1 auto" />
              <Button
                variant="contained"
                disabled={
                  importing ||
                  loading ||
                  reservingCodes ||
                  !missingVariants.length ||
                  hasMissingSupplierCode
                }
                onClick={handleImportMissing}
              >
                وارد کردن واریانت های جدید
              </Button>
            </Stack>
            <TableContainer
              sx={{
                width: '100%',
                overflowX: 'auto',
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
              }}
            >
              <Table
                sx={{
                  width: '100%',
                  minWidth: 0,
                  tableLayout: 'fixed',
                  '@media (max-width: 899.95px)': {
                    display: 'block',
                    '& thead': { display: 'none' },
                    '& tbody': { display: 'grid', gap: 1 },
                    '& tr': {
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: 0.75,
                      p: 1.25,
                      borderBottom: 1,
                      borderColor: 'divider',
                    },
                    '& td': {
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 0.35,
                      minWidth: 0,
                      border: 0,
                      p: 0.75,
                      '&::before': {
                        content: 'attr(data-label)',
                        color: 'text.secondary',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                      },
                    },
                    '& td:first-of-type, & td:nth-of-type(2)': { gridColumn: '1 / -1' },
                  },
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
                    <TableCell width={56}>#</TableCell>
                    <TableCell width="42%">واریانت دیجی کالا</TableCell>
                    <TableCell width="18%">کد فروشنده</TableCell>
                    <TableCell width="16%">قیمت</TableCell>
                    <TableCell width="18%">موجودی</TableCell>
                    <TableCell width="14%">وضعیت</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {response?.variants.map((item, index) => (
                    <TableRow key={item.product_variant_id} selected={!item.exists}>
                      <TableCell data-label="#">{index + 1}</TableCell>
                      <TableCell data-label="واریانت دیجی‌کالا">
                        <Stack direction="row" alignItems="center" gap={1}>
                          <Box
                            component="img"
                            src={item.image_src}
                            width={56}
                            height={56}
                            alt={item.title}
                            sx={{ borderRadius: 0.6 }}
                          />
                          <Stack>
                            <Typography
                              variant="body2"
                              component={Link}
                              target="_blank"
                              href={`https://seller.digikala.com/pwa/product/${productId}/variant`}
                            >
                              {item.title}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {item.product_variant_id}
                            </Typography>
                            <Stack direction="row" gap={0.5} flexWrap="wrap" mt={0.5}>
                              {dgkColorName(item) && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={`رنگ: ${dgkColorName(item)}`}
                                />
                              )}
                              {dgkSizeName(item) && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={`سایز: ${dgkSizeName(item)}`}
                                />
                              )}
                            </Stack>
                          </Stack>
                        </Stack>
                      </TableCell>
                      <TableCell data-label="کد فروشنده">
                        {item.supplier_code ? (
                          <Stack direction="row" gap={0.5} alignItems="center" flexWrap="wrap">
                            <Chip
                              color="success"
                              label={item.supplier_code}
                              title="کد تأییدشده دیجی‌کالا"
                            />
                            {item.site_supplier_code &&
                            item.site_supplier_code !== item.supplier_code ? (
                              <Chip
                                size="small"
                                color="info"
                                variant="outlined"
                                label={`سایت: ${item.site_supplier_code}`}
                              />
                            ) : null}
                          </Stack>
                        ) : item.site_supplier_code ? (
                          <Stack direction="row" gap={0.5} alignItems="center" flexWrap="wrap">
                            <Chip
                              color="info"
                              label={item.site_supplier_code}
                              title="کد سایت؛ هنوز در دیجی‌کالا ثبت نشده است"
                            />
                            <IconButton
                              size="small"
                              color="info"
                              aria-label="کپی کد سایت"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(
                                    item.site_supplier_code || '',
                                  );
                                  toast.success(`کد سایت ${item.site_supplier_code} کپی شد.`);
                                } catch {
                                  toast.error('کپی کد سایت انجام نشد.');
                                }
                              }}
                            >
                              <ContentCopyRoundedIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                        ) : (
                          <Chip color="error" label="ندارد" />
                        )}
                      </TableCell>
                      <TableCell data-label="قیمت">
                        {(item.price_sale / 10).toLocaleString('fa-IR')} تومان
                      </TableCell>
                      <TableCell data-label="موجودی">
                        <Stack gap={0.75}>
                          <Stack direction="row" gap={0.75} flexWrap="wrap">
                            <Chip
                              size="small"
                              color={item.active ? 'success' : 'warning'}
                              label={item.active ? 'فعال' : 'غیرفعال'}
                            />
                            <Chip
                              size="small"
                              color={
                                Number(item.marketplace_seller_stock) > 0 ? 'success' : 'error'
                              }
                              label={`موجودی: ${Number(item.marketplace_seller_stock ?? 0).toLocaleString('fa-IR')}`}
                            />
                          </Stack>
                          <DgkStockPatchControl
                            vendorId={vendorId}
                            dgkVariantId={Number(item.product_variant_id || item.id)}
                            initialStock={Number(item.marketplace_seller_stock ?? 0)}
                            onUpdated={(stock) => {
                              setResponse((current) => {
                                if (!current) return current;
                                return {
                                  ...current,
                                  variants: current.variants.map((variant) =>
                                    Number(variant.product_variant_id || variant.id) ===
                                    Number(item.product_variant_id || item.id)
                                      ? { ...variant, marketplace_seller_stock: stock }
                                      : variant,
                                  ),
                                };
                              });
                            }}
                          />
                        </Stack>
                      </TableCell>
                      <TableCell data-label="وضعیت">
                        <Stack direction="row" gap={0.75} flexWrap="wrap">
                          {item.exists ? (
                            <Chip color="success" label="در دیتابیس هست" />
                          ) : (
                            <Chip color="warning" label="جدید" />
                          )}
                          {!item.active ? (
                            <Chip
                              color="warning"
                              variant="outlined"
                              label="نیازمند فعال‌سازی در پنل دیجی‌کالا"
                            />
                          ) : null}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Stack>
        </DialogContent>
      </Dialog>
    </>
  );
}
