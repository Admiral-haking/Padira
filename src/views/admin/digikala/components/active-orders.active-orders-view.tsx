import { IDgkOrderResponse } from '@/services/digikala/sync-active-orders';
import { RefreshButton } from '@/components/refresh';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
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
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { copyShippingText } from '@/orders/utils/shippingText';
import ListFilterBar from '@/components/admin/list-filter-bar';
import MarketplacePresence, {
  type LinePresence,
} from '@/views/admin/orders/components/MarketplacePresence';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
import { type OrderItem, formatDate, commitmentColor } from './active-orders-helpers';

import type { useActiveOrdersController } from './active-orders.active-orders-controller';

type Model = ReturnType<typeof useActiveOrdersController>;

export function renderActiveOrders(model: Model) {
  const {
    vendorId,
    onNavigateTo,
    loading,
    setLoading,
    response,
    setResponse,
    presence,
    setPresence,
    error,
    setError,
    query,
    setQuery,
    deferredQuery,
    facets,
    setFacets,
    abortRef,
    page,
    setPage,
    cancelItem,
    setCancelItem,
    cancelReason,
    setCancelReason,
    cancelBusy,
    setCancelBusy,
    selected,
    setSelected,
    bulkCancelOpen,
    setBulkCancelOpen,
    bulkReason,
    setBulkReason,
    bulkBusy,
    setBulkBusy,
    bulkDone,
    setBulkDone,
    cancellationReasons,
    handleCancel,
    handleLoadOrders,
    filteredItems,
    selectableItems,
    selectableIds,
    selectedCount,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    handleBulkCopy,
    handleBulkCancel,
    totalRows,
    totalPages,
    pageSize,
    isInitialLoading,
    urgentCount,
    handleCopyOrder,
    orderStats,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: { xs: 1.5, md: 2 }, px: { xs: 1, md: 1.5 } }}>
      {loading && <LinearProgress />}

      <Paper
        elevation={0}
        sx={{ p: { xs: 1.5, md: 2 }, mb: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
          gap={1.5}
        >
          <Stack>
            <Stack direction="row" gap={1} alignItems="center">
              <Typography variant="h6" fontWeight={800}>
                سفارش‌های فعال دیجی‌کالا
              </Typography>
              {urgentCount > 0 && <Chip size="small" label={`${urgentCount} فوری`} color="error" />}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {totalRows.toLocaleString('fa-IR')} سفارش · صفحه {page.toLocaleString('fa-IR')} از{' '}
              {totalPages.toLocaleString('fa-IR')}
            </Typography>
            {orderStats && (
              <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 0.75 }}>
                <Chip
                  size="small"
                  variant="outlined"
                  color="info"
                  label={`ارسال توسط دیجی‌کالا: ${Number(
                    orderStats.all_shipped_by_dk ?? 0,
                  ).toLocaleString('fa-IR')}`}
                />
                <Chip
                  size="small"
                  variant="outlined"
                  color="success"
                  label={`ارسال توسط فروشنده: ${Number(
                    orderStats.shipped_by_seller_count ?? 0,
                  ).toLocaleString('fa-IR')}`}
                />
                {orderStats.seller_nearby_stores_order_count != null && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`فروشگاه‌های نزدیک: ${Number(
                      orderStats.seller_nearby_stores_order_count,
                    ).toLocaleString('fa-IR')}`}
                  />
                )}
              </Stack>
            )}
          </Stack>
          <RefreshButton disabled={loading} onClick={handleLoadOrders} />
        </Stack>
      </Paper>

      <ListFilterBar
        search={query}
        onSearchChange={(value) => {
          setQuery(value);
          setPage(1); // a new search starts from the first page upstream
        }}
        searchPlaceholder="فیلتر: شماره سفارش، عنوان، بارکد..."
        resultCount={filteredItems.length}
        onClear={() => {
          setQuery('');
          setFacets({ flags: [] });
          setPage(1);
        }}
        onFacetChange={(key, values) => setFacets((p) => ({ ...p, [key]: values }))}
        facets={[
          {
            key: 'flags',
            label: 'وضعیت',
            value: facets.flags,
            options: [
              { value: 'urgent', label: 'فوری (کمتر از ۲۴ ساعت)' },
              { value: 'cancelable', label: 'قابل لغو' },
            ],
          },
        ]}
      />

      {selectedCount > 0 && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 1.25,
            borderRadius: 2,
            bgcolor: 'action.selected',
            border: 1,
            borderColor: 'divider',
          }}
        >
          <Typography variant="body2" fontWeight={700}>
            {selectedCount.toLocaleString('fa-IR')} سفارش انتخاب شده
          </Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button size="small" variant="outlined" onClick={handleBulkCopy}>
              کپی متن گروهی
            </Button>
            <Button
              size="small"
              variant="contained"
              color="error"
              onClick={() => {
                setBulkReason('');
                setBulkCancelOpen(true);
              }}
            >
              لغو گروهی
            </Button>
            <Button size="small" color="inherit" onClick={() => setSelected(new Set())}>
              لغو انتخاب
            </Button>
          </Stack>
        </Stack>
      )}

      {error && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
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
          <Button variant="outlined" color="error" disabled={loading} onClick={handleLoadOrders}>
            تلاش دوباره
          </Button>
        </Stack>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Paper
              key={i}
              elevation={0}
              sx={{ p: 1.25, border: 1, borderColor: 'divider', borderRadius: 2 }}
            >
              <Stack direction="row" gap={1.5} alignItems="center">
                <Skeleton variant="rounded" width={60} height={60} />
                <Stack flex={1} spacing={0.75}>
                  <Skeleton variant="text" width="60%" />
                  <Skeleton variant="text" width="40%" />
                </Stack>
                <Skeleton variant="rounded" width={96} height={32} />
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      <TableContainer
        sx={{
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
          display: isInitialLoading ? 'none' : 'block',
        }}
      >
        <Table>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={someSelected}
                  disabled={selectableIds.length === 0}
                  onChange={(e) => toggleAll(e.target.checked)}
                  inputProps={{ 'aria-label': 'انتخاب همه' }}
                />
              </TableCell>
              <TableCell width={44}>#</TableCell>
              <TableCell width="30%">کالا</TableCell>
              <TableCell width="8%" align="center">
                تعداد
              </TableCell>
              <TableCell width="12%" align="center">
                تاریخ سفارش
              </TableCell>
              <TableCell width="12%" align="center">
                تاریخ تعهد
              </TableCell>
              <TableCell width="12%" align="center">
                کد محصول
              </TableCell>
              <TableCell width="12%">سایر پنل‌ها</TableCell>
              <TableCell width="12%" align="right">
                عملیات
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredItems.map((item, i) => (
              <TableRow
                key={`${item.order_id}-${item.order_item_id}`}
                selected={selected.has(item.order_item_id)}
              >
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={selected.has(item.order_item_id)}
                    disabled={!item.cancelable}
                    onChange={(e) => toggleOne(item.order_item_id, e.target.checked)}
                    inputProps={{ 'aria-label': `انتخاب سفارش ${item.order_id}` }}
                  />
                </TableCell>
                <TableCell>{i + 1 + (page - 1) * pageSize}</TableCell>
                <TableCell>
                  <Stack direction="row" alignItems="center" gap={1}>
                    <ZoomableImage
                      src={item.product_image_url}
                      width={52}
                      height={52}
                      alt={item.product_variant_title}
                    />
                    <Stack gap={0.5}>
                      <Typography
                        variant="body2"
                        component={Link}
                        target="_blank"
                        href={`https://seller.digikala.com/pwa/orders?sort=variant_id&page=1&search=${item.product_variant_id}`}
                        sx={{
                          color: 'inherit',
                          textDecoration: 'none',
                          '&:hover': { textDecoration: 'underline' },
                        }}
                      >
                        {item.product_variant_title}
                      </Typography>
                      <Stack direction="row" gap={0.5} flexWrap="wrap">
                        <Chip size="small" label={`سفارش ${item.order_id}`} color="primary" />
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`${(item.total_price / 10).toLocaleString('fa-IR')} تومان`}
                          color="primary"
                        />
                        {item.cancelable && (
                          <Chip size="small" label="قابل لغو" color="warning" variant="outlined" />
                        )}
                      </Stack>
                    </Stack>
                  </Stack>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="body2" fontWeight={600}>
                    {item.quantity}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="caption" color="text.secondary">
                    {item.order_created_at ? formatDate(item.order_created_at) : '—'}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  {item.commitment_date ? (
                    <Tooltip title={new Date(item.commitment_date).toLocaleString('fa-IR')}>
                      <Chip
                        size="small"
                        label={formatDate(item.commitment_date)}
                        color={commitmentColor(item.commitment_date)}
                      />
                    </Tooltip>
                  ) : (
                    '—'
                  )}
                </TableCell>
                <TableCell align="center">
                  {item.supplier_code ? (
                    <Button
                      size="small"
                      variant="outlined"
                      color="info"
                      component={Link}
                      target="_blank"
                      href={`/admin/catalog/variants?q=${item.supplier_code}`}
                    >
                      {item.supplier_code}
                    </Button>
                  ) : (
                    'N/A'
                  )}
                </TableCell>
                <TableCell>
                  <MarketplacePresence presence={presence?.[String(item.product_variant_id)]} />
                </TableCell>
                <TableCell align="right">
                  <Stack direction="row" gap={0.5} justifyContent="flex-end">
                    <Button size="small" variant="outlined" onClick={() => handleCopyOrder(item)}>
                      کپی متن
                    </Button>
                    {item.cancelable && (
                      <Tooltip title="لغو این سفارش">
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          startIcon={<CancelRoundedIcon fontSize="small" />}
                          onClick={() => {
                            setCancelItem(item);
                            setCancelReason('');
                          }}
                        >
                          لغو
                        </Button>
                      </Tooltip>
                    )}
                    {onNavigateTo && (
                      <Tooltip title="رفتن به بخش مرسوله‌ها">
                        <Button
                          size="small"
                          variant="contained"
                          color="secondary"
                          onClick={() => onNavigateTo(4)}
                          startIcon={<LocalShippingRoundedIcon fontSize="small" />}
                        >
                          مرسوله
                        </Button>
                      </Tooltip>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {!loading && response && response.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={9}>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    textAlign="center"
                    sx={{ py: 3 }}
                  >
                    سفارش فعالی برای نمایش دریافت نشد.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
            {!loading && response && response.items.length > 0 && filteredItems.length === 0 && (
              <TableRow>
                <TableCell colSpan={9}>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    textAlign="center"
                    sx={{ py: 3 }}
                  >
                    برای فیلتر «{query}» در این صفحه سفارشی پیدا نشد.
                  </Typography>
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
          تاریخ تعهد: 🟢 بیش از ۲۴ ساعت · 🟠 کمتر از ۲۴ ساعت · 🔴 گذشته
        </Typography>
        <Pagination
          page={page}
          count={totalPages}
          siblingCount={1}
          boundaryCount={1}
          onChange={(_, n) => {
            setPage(n);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        <PageJumper
          pages={totalPages}
          onJump={(p) => {
            setPage(p);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </Stack>

      <Dialog
        open={Boolean(cancelItem)}
        onClose={() => !cancelBusy && setCancelItem(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ position: 'relative', pr: 6 }}>
          لغو سفارش
          <DialogCloseButton onClose={() => setCancelItem(null)} disabled={cancelBusy} />
        </DialogTitle>
        <Divider />
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {cancelItem?.product_variant_title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              سفارش {cancelItem?.order_id} · تعداد {cancelItem?.quantity}
            </Typography>
            <TextField
              select
              size="small"
              label="دلیل لغو"
              fullWidth
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            >
              {cancellationReasons.length === 0 && (
                <MenuItem value="" disabled>
                  دلیلی در دسترس نیست
                </MenuItem>
              )}
              {cancellationReasons.map((r) => (
                <MenuItem key={r.id} value={r.id}>
                  {r.title}
                </MenuItem>
              ))}
            </TextField>
            <Typography variant="caption" color="error.main">
              لغو سفارش روی پنل دیجی‌کالا اعمال می‌شود و قابل بازگشت نیست.
            </Typography>
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions>
          <Button onClick={() => setCancelItem(null)} disabled={cancelBusy}>
            انصراف
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleCancel}
            disabled={cancelBusy || !cancelReason}
          >
            {cancelBusy ? <CircularProgress size={16} color="inherit" /> : 'تأیید لغو'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk cancel — one reason applied to every selected cancelable order. */}
      <Dialog
        open={bulkCancelOpen}
        onClose={() => !bulkBusy && setBulkCancelOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ position: 'relative', pr: 6 }}>
          لغو گروهی سفارش‌ها
          <DialogCloseButton onClose={() => setBulkCancelOpen(false)} disabled={bulkBusy} />
        </DialogTitle>
        <Divider />
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {selectedCount.toLocaleString('fa-IR')} سفارش انتخاب‌شده با یک دلیل لغو می‌شوند.
            </Typography>
            <TextField
              select
              size="small"
              label="دلیل لغو"
              fullWidth
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
              disabled={bulkBusy}
            >
              {cancellationReasons.length === 0 && (
                <MenuItem value="" disabled>
                  دلیلی در دسترس نیست
                </MenuItem>
              )}
              {cancellationReasons.map((r) => (
                <MenuItem key={r.id} value={r.id}>
                  {r.title}
                </MenuItem>
              ))}
            </TextField>
            {bulkBusy && (
              <Stack spacing={0.5}>
                <LinearProgress
                  variant="determinate"
                  value={(bulkDone / Math.max(1, selectedCount)) * 100}
                />
                <Typography variant="caption" color="text.secondary">
                  {bulkDone.toLocaleString('fa-IR')} از {selectedCount.toLocaleString('fa-IR')}
                </Typography>
              </Stack>
            )}
            <Typography variant="caption" color="error.main">
              لغو روی پنل دیجی‌کالا اعمال می‌شود و قابل بازگشت نیست.
            </Typography>
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions>
          <Button onClick={() => setBulkCancelOpen(false)} disabled={bulkBusy}>
            انصراف
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleBulkCancel}
            disabled={bulkBusy || !bulkReason}
          >
            {bulkBusy ? <CircularProgress size={16} color="inherit" /> : 'تأیید لغو گروهی'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
