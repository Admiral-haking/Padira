'use client';

import JalaliDateField from '@/components/jalali-date-field';
import { PageJumper } from '@/components/search/pagination';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import Link from 'next/link';
import { formatDate } from './active-orders-helpers';
import { exportCsv, toman, n } from './insight-helpers';
import {
  ORDER_TYPE_LABELS,
  SERIAL_STATUS_LABELS,
  SHIPPING_TYPE_LABELS,
  type HistoryOrderItem,
  type OrderHistoryType,
} from './order-history-types';

import type { useOrderHistoryController } from './order-history.order-history-controller';

type Model = ReturnType<typeof useOrderHistoryController>;

function chipLabel(value?: { title?: string; key?: string }) {
  return value?.title || value?.key || '';
}

function OrderHistorySerials({ item }: { item: HistoryOrderItem }) {
  const serials = item.serials ?? [];
  if (!serials.length) {
    return (
      <Typography variant="caption" color="text.secondary">
        سریالی برای این قلم ثبت نشده است.
      </Typography>
    );
  }
  return (
    <Stack spacing={0.5}>
      {serials.map((serial, index) => (
        <Stack key={`${serial.serial ?? index}`} direction="row" gap={1} flexWrap="wrap">
          <Typography variant="caption" fontFamily="monospace" fontWeight={700}>
            {serial.serial ?? '—'}
          </Typography>
          {serial.serial_status && (
            <Chip
              size="small"
              variant="outlined"
              label={SERIAL_STATUS_LABELS[serial.serial_status] ?? serial.serial_status}
            />
          )}
          {serial.warehouse_title && (
            <Typography variant="caption" color="text.secondary">
              انبار: {serial.warehouse_title}
            </Typography>
          )}
          {serial.order_shipped_at && (
            <Typography variant="caption" color="text.secondary">
              ارسال: {formatDate(serial.order_shipped_at)}
            </Typography>
          )}
          {serial.return_to_warehouse_at && (
            <Typography variant="caption" color="text.secondary">
              مرجوعی: {formatDate(serial.return_to_warehouse_at)}
            </Typography>
          )}
          {serial.return_reason && (
            <Typography variant="caption" color="error.main">
              دلیل مرجوعی: {serial.return_reason}
            </Typography>
          )}
        </Stack>
      ))}
    </Stack>
  );
}

function OrderHistoryRow({
  item,
  model,
  index,
}: {
  item: HistoryOrderItem;
  model: Model;
  index: number;
}) {
  const key = model.rowKey(item, index);
  const isOpen = model.expanded === key;
  const serialCount = item.serials?.length ?? 0;
  return (
    <>
      <TableRow hover>
        <TableCell width={40}>{(model.page - 1) * 50 + index + 1}</TableCell>
        <TableCell width="26%">
          <Stack direction="row" gap={1} alignItems="flex-start">
            {item.image_src && (
              <Box
                component="img"
                src={item.image_src}
                alt=""
                width={40}
                height={40}
                sx={{ borderRadius: 0.5, flexShrink: 0 }}
              />
            )}
            <Stack spacing={0.2} minWidth={0}>
              <Typography variant="body2" fontWeight={600}>
                {item.product_variant_title ?? '—'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                کد فروشنده: {item.product_supplier_code || '—'}
              </Typography>
              {item.product_url && (
                <Link href={item.product_url} target="_blank" rel="noreferrer">
                  <Typography variant="caption" color="primary">
                    صفحه کالا
                  </Typography>
                </Link>
              )}
            </Stack>
          </Stack>
        </TableCell>
        <TableCell width="14%">
          <Stack spacing={0.2}>
            <Typography variant="body2" fontFamily="monospace">
              {item.order_id ?? '—'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatDate(item.order_created_at ?? '')}
            </Typography>
          </Stack>
        </TableCell>
        <TableCell width="18%">
          <Stack direction="row" gap={0.5} flexWrap="wrap">
            {chipLabel(item.order_status) && (
              <Chip size="small" label={chipLabel(item.order_status)} />
            )}
            {chipLabel(item.payment_type) && (
              <Chip size="small" variant="outlined" label={chipLabel(item.payment_type)} />
            )}
            {chipLabel(item.sell_type) && (
              <Chip size="small" variant="outlined" label={chipLabel(item.sell_type)} />
            )}
            {chipLabel(item.shipping_type) && (
              <Chip size="small" variant="outlined" label={chipLabel(item.shipping_type)} />
            )}
          </Stack>
        </TableCell>
        <TableCell width="8%">{n(item.quantity ?? 0)}</TableCell>
        <TableCell width="12%">
          <Stack spacing={0.2}>
            <Typography variant="body2">{toman(item.unit_price ?? 0)} ت</Typography>
            {item.unit_discount ? (
              <Typography variant="caption" color="error.main">
                تخفیف: {toman(item.unit_discount)} ت
              </Typography>
            ) : null}
          </Stack>
        </TableCell>
        <TableCell width="12%">
          <Stack spacing={0.2}>
            <Typography variant="body2" fontWeight={700}>
              {toman(item.total_price ?? 0)} ت
            </Typography>
            {item.seller_voucher_title && (
              <Typography variant="caption" color="text.secondary">
                {item.seller_voucher_title}
              </Typography>
            )}
          </Stack>
        </TableCell>
        <TableCell width={90} align="center">
          <Stack direction="row" gap={0.25} justifyContent="center">
            <Tooltip title={serialCount ? `${serialCount} سریال` : 'سریالی ثبت نشده'}>
              <span>
                <IconButton
                  size="small"
                  disabled={!serialCount}
                  onClick={() => model.setExpanded(isOpen ? null : key)}
                >
                  <ExpandMoreRoundedIcon
                    fontSize="small"
                    sx={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: '0.2s' }}
                  />
                </IconButton>
              </span>
            </Tooltip>
            {item.product_url && (
              <Tooltip title="بازکردن در دیجی‌کالا">
                <IconButton size="small" component={Link} href={item.product_url} target="_blank">
                  <OpenInNewRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        </TableCell>
      </TableRow>
      {isOpen && (
        <TableRow>
          <TableCell colSpan={8} sx={{ bgcolor: 'action.hover' }}>
            <Collapse in>
              <Box sx={{ py: 1 }}>
                <OrderHistorySerials item={item} />
              </Box>
            </Collapse>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

export function renderOrderHistory(model: Model) {
  const { filters, updateFilter, resetFilters, loading, error, items, totalRows, totalPages } =
    model;
  const isInitialLoading = loading && !items.length;

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 1 }} />}

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 1.5 }}
      >
        <Stack>
          <Typography variant="h6" fontWeight={800}>
            تاریخچه سفارش‌های دیجی‌کالا
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {totalRows.toLocaleString('fa-IR')} سفارش — صفحه {model.page.toLocaleString('fa-IR')} از{' '}
            {totalPages.toLocaleString('fa-IR')}
          </Typography>
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadRoundedIcon fontSize="small" />}
            disabled={!items.length}
            onClick={() =>
              exportCsv(
                'dgk-order-history',
                items.map((item) => ({
                  order_id: item.order_id ?? '',
                  created_at: item.order_created_at ?? '',
                  title: item.product_variant_title ?? '',
                  supplier_code: item.product_supplier_code ?? '',
                  quantity: item.quantity ?? 0,
                  unit_price_toman: toman(item.unit_price ?? 0),
                  total_price_toman: toman(item.total_price ?? 0),
                  status: chipLabel(item.order_status),
                  payment: chipLabel(item.payment_type),
                  shipping: chipLabel(item.shipping_type),
                })) as Record<string, unknown>[],
                [
                  { key: 'order_id', label: 'شماره سفارش' },
                  { key: 'created_at', label: 'تاریخ' },
                  { key: 'title', label: 'کالا' },
                  { key: 'supplier_code', label: 'کد فروشنده' },
                  { key: 'quantity', label: 'تعداد' },
                  { key: 'unit_price_toman', label: 'قیمت واحد (تومان)' },
                  { key: 'total_price_toman', label: 'مبلغ کل (تومان)' },
                  { key: 'status', label: 'وضعیت' },
                  { key: 'payment', label: 'پرداخت' },
                  { key: 'shipping', label: 'ارسال' },
                ],
              )
            }
          >
            خروجی CSV
          </Button>
          <RefreshButton disabled={loading} onClick={model.load} />
        </Stack>
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} gap={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
        <TextField
          size="small"
          select
          label="نوع سفارش"
          value={filters.orderType}
          onChange={(e) => updateFilter('orderType', e.target.value as OrderHistoryType)}
          sx={{ minWidth: 150 }}
        >
          {Object.entries(ORDER_TYPE_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          select
          label="نوع ارسال"
          value={filters.shippingType}
          onChange={(e) => updateFilter('shippingType', e.target.value as never)}
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="">همه</MenuItem>
          {Object.entries(SHIPPING_TYPE_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <JalaliDateField
          size="small"
          label="از تاریخ"
          value={filters.from}
          onChange={(value) => updateFilter('from', value)}
          className="min-w-[150px]"
        />
        <JalaliDateField
          size="small"
          label="تا تاریخ"
          value={filters.to}
          onChange={(value) => updateFilter('to', value)}
          className="min-w-[150px]"
        />
        <TextField
          size="small"
          label="جست‌وجو"
          value={filters.search}
          onChange={(e) => updateFilter('search', e.target.value)}
          placeholder="شماره سفارش، سریال، کد فروشنده…"
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ flex: 1, minWidth: 200 }}
        />
        <Button size="small" color="inherit" onClick={resetFilters}>
          پاک‌کردن فیلترها
        </Button>
      </Stack>

      {error && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 2,
            border: 1,
            borderColor: 'error.light',
            borderRadius: 2,
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
          }}
        >
          <Typography variant="body2" color="error.main">
            {error}
          </Typography>
          <Button
            variant="outlined"
            color="error"
            size="small"
            disabled={loading}
            onClick={model.load}
          >
            تلاش دوباره
          </Button>
        </Stack>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} height={56} sx={{ borderRadius: 1 }} />
          ))}
        </Stack>
      )}

      <TableContainer
        sx={{
          display: isInitialLoading ? 'none' : 'block',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          overflowX: 'auto',
        }}
      >
        <Table sx={{ minWidth: 1000 }}>
          <TableHead>
            <TableRow>
              <TableCell width={40}>#</TableCell>
              <TableCell width="26%">کالا</TableCell>
              <TableCell width="14%">سفارش</TableCell>
              <TableCell width="18%">وضعیت</TableCell>
              <TableCell width="8%">تعداد</TableCell>
              <TableCell width="12%">قیمت واحد</TableCell>
              <TableCell width="12%">مبلغ کل</TableCell>
              <TableCell width={90} align="center">
                جزئیات
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item, index) => (
              <OrderHistoryRow
                key={model.rowKey(item, index)}
                item={item}
                model={model}
                index={index}
              />
            ))}
            {!isInitialLoading && !items.length && (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Stack alignItems="center" spacing={1} sx={{ py: 4 }}>
                    <Typography variant="subtitle2">سفارشی با این فیلترها یافت نشد</Typography>
                    <Typography variant="caption" color="text.secondary">
                      بازهٔ تاریخ را بازتر کنید یا نوع سفارش را تغییر دهید.
                    </Typography>
                    <Button variant="outlined" size="small" onClick={resetFilters}>
                      پاک‌کردن فیلترها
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
        <Divider sx={{ flex: 1, display: { xs: 'none', sm: 'block' } }} />
        <Pagination
          page={model.page}
          count={totalPages}
          siblingCount={1}
          boundaryCount={1}
          onChange={(_, value) => model.setPage(value)}
        />
        <PageJumper pages={totalPages} onJump={(value) => model.setPage(value)} />
        {loading && <CircularProgress size={16} />}
      </Stack>
    </Box>
  );
}
