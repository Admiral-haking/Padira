'use client';

import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import DataObjectRoundedIcon from '@mui/icons-material/DataObjectRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Pagination,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { toast } from 'sonner';

import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest, safeJson } from '@/utils/axios-request';

const PAGE_SIZE = 25;

const ATTRIBUTE_LABELS: Record<string, string> = {
  size: 'سایز',
  color: 'رنگ',
  volume: 'حجم',
  weightGrams: 'وزن',
  skin_type: 'نوع پوست',
  shade_number: 'شماره رنگ',
};

function splitVariantLabel(label: string) {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (const character of label) {
    if (character === '{') depth += 1;
    if (character === '}') depth = Math.max(0, depth - 1);
    if (character === '،' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else current += character;
  }
  if (current.trim()) parts.push(current.trim());
  return parts.map((part) => {
    const separator = part.indexOf(':');
    const key = separator > -1 ? part.slice(0, separator).trim() : '';
    const rawValue = separator > -1 ? part.slice(separator + 1).trim() : part;
    let jsonValue: Record<string, unknown> | null = null;
    if (rawValue.startsWith('{')) {
      try {
        const parsed = JSON.parse(rawValue);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) jsonValue = parsed;
      } catch {
        // Keep malformed legacy values readable as plain text.
      }
    }
    return { key, label: ATTRIBUTE_LABELS[key] ?? key, value: rawValue, jsonValue };
  });
}

type MissingSellerCodeRow = {
  id: string;
  marketplace: 'digikala';
  vendorId: string;
  productId: string;
  variantId: string;
  productTitle: string;
  productSlug: string;
  variantLabel: string;
  sellerCode: string;
  sellerCodeSource: 'sku' | 'barcode';
  sellerCodeSourcePanel: 'central_catalog';
  sellerCodeSourceLabel: string;
  status: 'missing_in_vendor';
  editHref: string;
  digikalaProductId?: number;
  updatedAt?: string;
};

type MissingSellerCodesResponse = {
  marketplace: 'digikala';
  vendors: string[];
  byVendor: Record<string, MissingSellerCodeRow[]>;
  data: MissingSellerCodeRow[];
  stats: {
    total: number;
    vendors: number;
  };
  generatedAt: string;
};

const fetcher = async (url: string): Promise<MissingSellerCodesResponse> => {
  const response = await axiosRequest(url, { credentials: 'include' });
  const json = await safeJson<Partial<MissingSellerCodesResponse> & { error?: string }>(response);
  if (!response.ok) {
    const detail = json?.error || `خطای سرور (کد ${response.status})`;
    throw new Error(
      response.status === 504
        ? `پاسخ دیجی‌کالا دیر رسید. دوباره تلاش کنید؛ فهرست قبلی حفظ می‌شود. (${detail})`
        : detail,
    );
  }
  return json as MissingSellerCodesResponse;
};

async function auditCopy(row: MissingSellerCodeRow) {
  await axiosRequest('/api/admin/marketplace-linkage/missing-seller-codes', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'copy',
      rowId: row.id,
      vendorId: row.vendorId,
      productId: row.productId,
      variantId: row.variantId,
      sellerCode: row.sellerCode,
    }),
  }).catch(() => undefined);
}

export default function MissingSellerCodesPanel() {
  const { data, error, isLoading, isValidating, mutate } =
    useRequestCache<MissingSellerCodesResponse>(
      '/api/admin/marketplace-linkage/missing-seller-codes',
      fetcher,
      { refreshInterval: 15_000, keepPreviousData: true },
    );
  const vendors = data?.vendors ?? [];
  const [selectedVendor, setSelectedVendor] = useState('');
  const [page, setPage] = useState(1);
  const activeVendor = selectedVendor || vendors[0] || '';
  const rows = useMemo(
    () => (activeVendor ? (data?.byVendor?.[activeVendor] ?? []) : []),
    [activeVendor, data?.byVendor],
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const visibleRows = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    return rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  }, [page, rows, totalPages]);
  const sourceCounts = useMemo(
    () =>
      rows.reduce(
        (counts, row) => {
          counts[row.sellerCodeSource] += 1;
          return counts;
        },
        { barcode: 0, sku: 0 },
      ),
    [rows],
  );

  const handleCopy = async (row: MissingSellerCodeRow) => {
    try {
      await navigator.clipboard.writeText(row.sellerCode);
      toast.success(row.sellerCodeSource === 'barcode' ? 'بارکد سایت کپی شد.' : 'SKU سایت کپی شد.');
      auditCopy(row);
    } catch {
      toast.error('کپی کد انجام نشد؛ دسترسی clipboard مرورگر را بررسی کنید.');
    }
  };

  const openEditPage = (row: MissingSellerCodeRow) => {
    window.location.href = row.editHref;
  };

  const digikalaProductIdOf = (row: MissingSellerCodeRow) => {
    if (row.digikalaProductId && row.digikalaProductId > 0) return row.digikalaProductId;
    const slugCode = String(row.productSlug || '').match(/^(\d{5,})/);
    return slugCode ? Number(slugCode[1]) : undefined;
  };

  const handleRowKeyDown = (
    event: KeyboardEvent<HTMLTableRowElement>,
    row: MissingSellerCodeRow,
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openEditPage(row);
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 1, border: 1, borderColor: 'divider' }}
    >
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.25}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', md: 'center' }}
        >
          <Box>
            <Typography variant="h6" fontWeight={950}>
              کدهای سایتِ مپ‌نشده در دیجی‌کالا
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.8 }}>
              هر حساب فقط تنوع‌هایی را نشان می‌دهد که در کاتالوگ سایت کد دارند اما هنوز در همان حساب
              دیجی‌کالا مپ نشده‌اند؛ برای کپی، بارکد سایت اولویت دارد.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip
              icon={<Inventory2OutlinedIcon />}
              color={data?.stats.total ? 'warning' : 'success'}
              label={`${(data?.stats.total ?? 0).toLocaleString('fa-IR')} تنوع نیازمند مپ`}
            />
            <Button
              variant="outlined"
              startIcon={<RefreshRoundedIcon />}
              onClick={() => mutate(undefined, true)}
              disabled={isValidating}
              sx={{ minHeight: 40 }}
            >
              بروزرسانی
            </Button>
            <Chip
              icon={<SyncRoundedIcon />}
              variant="outlined"
              color={error ? 'error' : isValidating ? 'warning' : 'success'}
              label={error ? 'خطای sync' : isValidating ? 'درحال sync' : 'sync زنده'}
            />
          </Stack>
        </Stack>

        {isLoading || isValidating ? <LinearProgress /> : null}
        {error ? (
          <Alert severity="error">
            {error instanceof Error ? error.message : 'دریافت لیست ناموفق بود.'}
          </Alert>
        ) : null}

        {vendors.length ? (
          <Tabs
            value={activeVendor}
            onChange={(_, value: string) => {
              setSelectedVendor(value);
              setPage(1);
            }}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            aria-label="حساب‌های دیجی‌کالا"
            sx={{
              minHeight: 48,
              '& .MuiTab-root': { minHeight: 48, fontWeight: 800 },
            }}
          >
            {vendors.map((vendorId) => (
              <Tab
                key={vendorId}
                value={vendorId}
                label={`حساب ${vendorId} · ${(data?.byVendor?.[vendorId]?.length ?? 0).toLocaleString('fa-IR')} مورد`}
              />
            ))}
          </Tabs>
        ) : !isLoading ? (
          <Alert severity="info">هنوز حساب دیجی‌کالا ثبت نشده است.</Alert>
        ) : null}

        {activeVendor ? (
          rows.length ? (
            <>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Chip
                  size="small"
                  variant="outlined"
                  color="success"
                  label={`بارکد سایت: ${sourceCounts.barcode.toLocaleString('fa-IR')}`}
                />
                <Chip
                  size="small"
                  variant="outlined"
                  label={`SKU سایت: ${sourceCounts.sku.toLocaleString('fa-IR')}`}
                />
                <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>
                  کد انتخاب‌شده برای کپی در ستون سوم نمایش داده می‌شود.
                </Typography>
              </Stack>
              <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
                <Table stickyHeader size="small" sx={{ minWidth: 1100 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>کالا</TableCell>
                      <TableCell>تنوع</TableCell>
                      <TableCell>بارکد/کد سایت</TableCell>
                      <TableCell>وضعیت</TableCell>
                      <TableCell align="center">اقدام</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleRows.map((row) => (
                      <TableRow
                        key={row.id}
                        hover
                        tabIndex={0}
                        sx={{
                          cursor: 'pointer',
                          '&:focus-visible': {
                            outline: '2px solid',
                            outlineColor: 'secondary.main',
                            outlineOffset: -2,
                          },
                        }}
                        onClick={() => openEditPage(row)}
                        onKeyDown={(event) => handleRowKeyDown(event, row)}
                      >
                        <TableCell sx={{ width: '25%', maxWidth: 320, verticalAlign: 'top' }}>
                          <Stack direction="row" spacing={1} alignItems="flex-start">
                            <Inventory2OutlinedIcon
                              color="primary"
                              fontSize="small"
                              sx={{ mt: 0.35 }}
                            />
                            <Box>
                              <Typography variant="body2" fontWeight={850} sx={{ lineHeight: 1.7 }}>
                                {row.productTitle || 'بدون عنوان'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" dir="ltr">
                                {row.productId}
                              </Typography>
                              {digikalaProductIdOf(row) ? (
                                <Typography
                                  variant="caption"
                                  color="info.main"
                                  dir="ltr"
                                  display="block"
                                >
                                  شناسه دیجی‌کالا: {digikalaProductIdOf(row)}
                                </Typography>
                              ) : null}
                            </Box>
                          </Stack>
                        </TableCell>
                        <TableCell sx={{ width: '30%', maxWidth: 340, verticalAlign: 'top' }}>
                          <Stack direction="row" spacing={1} alignItems="flex-start">
                            <DataObjectRoundedIcon
                              color="action"
                              fontSize="small"
                              sx={{ mt: 0.35 }}
                            />
                            <Stack spacing={0.75} sx={{ minWidth: 0 }}>
                              {splitVariantLabel(row.variantLabel).map((attribute) => (
                                <Box key={`${attribute.key}-${attribute.value}`}>
                                  <Typography
                                    component="span"
                                    variant="caption"
                                    color="text.secondary"
                                    fontWeight={800}
                                  >
                                    {attribute.label}:
                                  </Typography>{' '}
                                  <Typography
                                    component="span"
                                    variant="body2"
                                    sx={{ overflowWrap: 'anywhere' }}
                                  >
                                    {attribute.jsonValue ? (
                                      <Box
                                        component="code"
                                        dir="ltr"
                                        sx={{
                                          display: 'inline-block',
                                          px: 0.75,
                                          py: 0.25,
                                          borderRadius: 1,
                                          bgcolor: 'action.hover',
                                          fontSize: '0.75rem',
                                        }}
                                      >
                                        {JSON.stringify(attribute.jsonValue, null, 0)}
                                      </Box>
                                    ) : (
                                      attribute.value
                                    )}
                                  </Typography>
                                </Box>
                              ))}
                            </Stack>
                          </Stack>
                          <Typography variant="caption" color="text.secondary" dir="ltr">
                            {row.variantId}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                            <Typography
                              variant="body2"
                              fontWeight={900}
                              dir="ltr"
                              sx={{ fontFamily: 'monospace', letterSpacing: 0.2 }}
                            >
                              {row.sellerCode}
                            </Typography>
                            <Chip
                              size="small"
                              variant="outlined"
                              color={row.sellerCodeSource === 'barcode' ? 'success' : 'default'}
                              label={
                                row.sellerCodeSource === 'barcode' ? 'Barcode سایت' : 'SKU سایت'
                              }
                            />
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Chip color="warning" size="small" label="در این حساب نیست" />
                        </TableCell>
                        <TableCell align="center">
                          <Stack direction="row" spacing={0.5} justifyContent="center">
                            <Tooltip
                              title={
                                row.sellerCodeSource === 'barcode'
                                  ? 'کپی بارکد سایت'
                                  : 'کپی SKU سایت'
                              }
                            >
                              <IconButton
                                size="small"
                                color="primary"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleCopy(row);
                                }}
                              >
                                <ContentCopyRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="باز کردن همان محصول در پنل دیجی‌کالا">
                              <IconButton
                                size="small"
                                color="success"
                                component="a"
                                href={
                                  digikalaProductIdOf(row)
                                    ? `https://seller.digikala.com/pwa/product/${encodeURIComponent(
                                        digikalaProductIdOf(row)!,
                                      )}/variant`
                                    : row.editHref
                                }
                                target="_blank"
                                rel="noreferrer"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <OpenInNewRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="ویرایش کالا">
                              <IconButton
                                size="small"
                                LinkComponent={Link}
                                href={row.editHref}
                                onClick={(event) => event.stopPropagation()}
                              >
                                <EditRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="باز کردن در تب جدید">
                              <IconButton
                                size="small"
                                LinkComponent={Link}
                                href={row.editHref}
                                target="_blank"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <OpenInNewRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              {rows.length > PAGE_SIZE ? (
                <Stack direction="row" justifyContent="center" sx={{ pt: 1 }}>
                  <Pagination
                    page={Math.min(page, totalPages)}
                    count={totalPages}
                    onChange={(_, value) => setPage(value)}
                    color="primary"
                    size="small"
                  />
                </Stack>
              ) : null}
            </>
          ) : (
            <Alert severity="success">
              برای حساب {activeVendor} همه کدهای مرکزی موجود، مپ شده‌اند.
            </Alert>
          )
        ) : null}
      </Stack>
    </Paper>
  );
}
